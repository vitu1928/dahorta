#!/usr/bin/env bash
set -Eeuo pipefail

data_directory=/var/lib/mysql
credentials_file="${data_directory}/.dahorta-db-credentials"
seed_marker="${data_directory}/.dahorta-demo-seed-applied"
orders_seed_marker="${data_directory}/.dahorta-demo-orders-seed-applied"
mysql_pid=""
api_pid=""

mkdir -p "$data_directory"

if [[ -s "$credentials_file" ]]; then
  mapfile -t credentials < "$credentials_file"
  if [[ "${#credentials[@]}" -ne 2 || -z "${credentials[0]}" || -z "${credentials[1]}" ]]; then
    echo "Credenciais internas do banco estão inválidas no volume persistente." >&2
    exit 1
  fi
  mysql_root_password="${credentials[0]}"
  app_password="${credentials[1]}"
elif [[ -d "${data_directory}/mysql" ]]; then
  echo "O volume já contém um banco sem as credenciais internas desta imagem; importe os dados ou use um volume vazio." >&2
  exit 1
else
  mysql_root_password="$(openssl rand -hex 32)"
  app_password="$(openssl rand -hex 32)"
  temporary_credentials_file="${credentials_file}.$$"
  (
    umask 077
    printf '%s\n%s\n' "$mysql_root_password" "$app_password" > "$temporary_credentials_file"
  )
  mv "$temporary_credentials_file" "$credentials_file"
fi

export MYSQL_DATABASE=dahorta
export MYSQL_USER=dahorta
export MYSQL_ROOT_PASSWORD="$mysql_root_password"
export MYSQL_PASSWORD="$app_password"
export DB_URL='jdbc:mysql://127.0.0.1:3306/dahorta?createDatabaseIfNotExist=true&serverTimezone=UTC'
export DB_USERNAME=dahorta
export DB_PASSWORD="$app_password"

shutdown_services() {
  local exit_code=$?
  trap - EXIT INT TERM

  if [[ -n "$api_pid" ]] && kill -0 "$api_pid" 2>/dev/null; then
    kill -TERM "$api_pid" 2>/dev/null || true
    wait "$api_pid" 2>/dev/null || true
  fi

  if [[ -n "$mysql_pid" ]] && kill -0 "$mysql_pid" 2>/dev/null; then
    if ! MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqladmin --protocol=TCP \
      --host=127.0.0.1 --user=root shutdown; then
      echo "Não foi possível encerrar o MySQL de forma limpa." >&2
      kill -TERM "$mysql_pid" 2>/dev/null || true
    fi
    wait "$mysql_pid" 2>/dev/null || true
  fi

  exit "$exit_code"
}
trap shutdown_services EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

/usr/local/bin/docker-entrypoint.sh mysqld --bind-address=127.0.0.1 &
mysql_pid=$!

mysql_ready=false
for ((attempt = 0; attempt < 120; attempt++)); do
  if MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqladmin --protocol=TCP \
    --host=127.0.0.1 --connect-timeout=2 --user=root ping --silent >/dev/null 2>&1; then
    mysql_ready=true
    break
  fi
  if ! kill -0 "$mysql_pid" 2>/dev/null; then
    wait "$mysql_pid" || true
    echo "O MySQL encerrou antes de ficar disponível." >&2
    exit 1
  fi
  sleep 1
done

if [[ "$mysql_ready" != true ]]; then
  echo "O MySQL não ficou disponível após 120 segundos." >&2
  exit 1
fi

if ! MYSQL_PWD="$MYSQL_PASSWORD" mysql --protocol=TCP --host=127.0.0.1 \
  --user="$MYSQL_USER" "$MYSQL_DATABASE" --execute='SELECT 1' >/dev/null; then
  echo "Não foi possível autenticar o usuário interno da aplicação no MySQL." >&2
  exit 1
fi

echo "MySQL pronto; iniciando a API na porta ${PORT:-8080}."
gosu mysql env -u MYSQL_ROOT_PASSWORD -u MYSQL_PASSWORD -u MYSQL_USER \
  java -jar /app/dahorta-api.jar --server.port="${PORT:-8080}" &
api_pid=$!

api_ready=false
for ((attempt = 0; attempt < 180; attempt++)); do
  if curl --fail --silent --max-time 2 \
    "http://127.0.0.1:${PORT:-8080}/api/v1/produtos" >/dev/null; then
    api_ready=true
    break
  fi
  if ! kill -0 "$api_pid" 2>/dev/null; then
    wait "$api_pid" || true
    echo "A API encerrou antes de inicializar o catálogo." >&2
    exit 1
  fi
  sleep 2
done

if [[ "$api_ready" != true ]]; then
  echo "A API não respondeu em /api/v1/produtos após 6 minutos." >&2
  exit 1
fi

if [[ ! -s "$seed_marker" ]]; then
  admin_count="$(MYSQL_PWD="$MYSQL_PASSWORD" mysql --protocol=TCP --host=127.0.0.1 \
    --user="$MYSQL_USER" --database="$MYSQL_DATABASE" --batch --skip-column-names \
    --execute="SELECT COUNT(*) FROM usuarios WHERE perfil = 'ADMIN' AND ativo = TRUE")"
  if [[ "$admin_count" -lt 1 ]]; then
    echo "Configure ADMIN_EMAIL/ADMIN_PASSWORD antes de aplicar a carga demonstrativa." >&2
    exit 1
  fi

  echo "Aplicando carga demonstrativa única no banco persistente."
  if ! MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --protocol=TCP --host=127.0.0.1 \
    --user=root --database="$MYSQL_DATABASE" < /app/demo-seed.sql; then
    echo "A carga demonstrativa falhou; será tentada novamente no próximo início." >&2
    exit 1
  fi

  temporary_seed_marker="${seed_marker}.$$"
  (
    umask 077
    printf 'demo-seed-v1\n' > "$temporary_seed_marker"
  )
  mv "$temporary_seed_marker" "$seed_marker"
else
  echo "Carga demonstrativa já aplicada neste volume; nenhuma linha será reaplicada."
fi

if [[ ! -s "$orders_seed_marker" ]]; then
  demo_customer_count="$(MYSQL_PWD="$MYSQL_PASSWORD" mysql --protocol=TCP --host=127.0.0.1 \
    --user="$MYSQL_USER" --database="$MYSQL_DATABASE" --batch --skip-column-names \
    --execute="SELECT COUNT(*) FROM usuarios WHERE email = 'pedidos.demonstracao@dahorta.invalid' AND perfil = 'CLIENTE' AND ativo = TRUE")"

  if [[ "$demo_customer_count" -eq 0 ]]; then
    demo_customer_password="$(openssl rand -hex 32)"
    registration_status="$(
      printf '{"nome":"Cliente demonstrativo","email":"pedidos.demonstracao@dahorta.invalid","senha":"%s","telefone":null}' \
        "$demo_customer_password" |
        curl --silent --show-error --output /dev/null --write-out '%{http_code}' \
          --max-time 15 --header 'Content-Type: application/json' \
          --data-binary @- "http://127.0.0.1:${PORT:-8080}/api/v1/auth/register"
    )"
    unset demo_customer_password
    if [[ "$registration_status" != "201" ]]; then
      echo "Não foi possível criar a conta cliente necessária para os pedidos demonstrativos." >&2
      exit 1
    fi
  fi

  echo "Aplicando 100 pedidos demonstrativos entregues."
  if ! MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --protocol=TCP --host=127.0.0.1 \
    --user=root --database="$MYSQL_DATABASE" < /app/demo-orders-seed.sql; then
    echo "A carga de pedidos demonstrativos falhou; será tentada novamente no próximo início." >&2
    exit 1
  fi

  demo_order_summary="$(MYSQL_PWD="$MYSQL_PASSWORD" mysql --protocol=TCP --host=127.0.0.1 \
    --user="$MYSQL_USER" --database="$MYSQL_DATABASE" --batch --skip-column-names \
    --execute="SELECT COUNT(*), ROUND(SUM(total), 2) FROM pedidos WHERE observacoes LIKE 'DADO FICTICIO - NAO E VENDA REAL. DEMO-ORDERS-%'")"
  demo_order_count="${demo_order_summary%%$'\t'*}"
  if [[ "$demo_order_count" != "100" ]]; then
    echo "Esperados 100 pedidos demonstrativos, encontrados ${demo_order_count:-0}." >&2
    exit 1
  fi

  temporary_orders_seed_marker="${orders_seed_marker}.$$"
  (
    umask 077
    printf 'demo-orders-seed-v1\n' > "$temporary_orders_seed_marker"
  )
  mv "$temporary_orders_seed_marker" "$orders_seed_marker"
  echo "Pedidos demonstrativos aplicados. Quantidade e faturamento (R$): ${demo_order_summary}."
else
  echo "Pedidos demonstrativos já aplicados neste volume."
fi

wait "$api_pid"
