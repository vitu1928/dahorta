-- Cem pedidos ficticios entregues, com faturamento proximo de R$ 1 milhao.
-- Nao representam vendas reais e nao alteram o saldo de estoque.
USE dahorta;
START TRANSACTION;

SET @demo_orders_customer_id = (
    SELECT id
    FROM usuarios
    WHERE email = 'pedidos.demonstracao@dahorta.invalid'
      AND perfil = 'CLIENTE'
      AND ativo = TRUE
    LIMIT 1
);
SET @demo_orders_motoboy_id = (
    SELECT id
    FROM usuarios
    WHERE perfil = 'MOTOBOY'
      AND ativo = TRUE
    ORDER BY id
    LIMIT 1
);

INSERT INTO pedidos (
    cliente_id,
    motoboy_id,
    cupom_id,
    cupom_codigo,
    status,
    metodo_pagamento,
    endereco_rotulo,
    endereco_rua,
    endereco_numero,
    endereco_complemento,
    endereco_bairro,
    endereco_cidade,
    endereco_cep,
    subtotal,
    taxa_entrega,
    desconto,
    total,
    observacoes,
    codigo_entrega_hash,
    criado_em,
    atualizado_em,
    versao
)
WITH RECURSIVE sequence_numbers (order_number) AS (
    SELECT 1
    UNION ALL
    SELECT order_number + 1
    FROM sequence_numbers
    WHERE order_number < 100
),
available_products AS (
    SELECT id,
           nome,
           preco,
           ROW_NUMBER() OVER (ORDER BY id) AS product_number,
           COUNT(*) OVER () AS product_count
    FROM produtos
    WHERE disponivel = TRUE
      AND nome <> 'Combo Casal Fitness'
),
seed_orders AS (
    SELECT sequence_numbers.order_number,
           product.id AS product_id,
           product.nome AS product_name,
           product.preco AS unit_price,
           GREATEST(1, FLOOR((10000.00 - 6.00) / product.preco)) AS quantity
    FROM sequence_numbers
    JOIN available_products product
      ON product.product_number =
         MOD(sequence_numbers.order_number - 1, product.product_count) + 1
)
SELECT @demo_orders_customer_id,
       @demo_orders_motoboy_id,
       NULL,
       NULL,
       'ENTREGUE',
       'PIX',
       'Pedido demonstrativo',
       'Rua Demonstrativa',
       CAST(seed_orders.order_number AS CHAR),
       NULL,
       'Centro',
       'Campinas',
       '13010-000',
       ROUND(seed_orders.unit_price * seed_orders.quantity, 2),
       6.00,
       0.00,
       ROUND(seed_orders.unit_price * seed_orders.quantity + 6.00, 2),
       CONCAT(
           'DADO FICTICIO - NAO E VENDA REAL. DEMO-ORDERS-',
           LPAD(seed_orders.order_number, 3, '0')
       ),
       NULL,
       TIMESTAMP(
           DATE_SUB(CURRENT_DATE, INTERVAL FLOOR((100 - seed_orders.order_number) * 90 / 99) DAY),
           MAKETIME(9 + MOD(seed_orders.order_number, 10), MOD(seed_orders.order_number * 13, 60), 0)
       ),
       TIMESTAMP(
           DATE_SUB(CURRENT_DATE, INTERVAL FLOOR((100 - seed_orders.order_number) * 90 / 99) DAY),
           MAKETIME(10 + MOD(seed_orders.order_number, 10), MOD(seed_orders.order_number * 13, 60), 0)
       ),
       0
FROM seed_orders
WHERE @demo_orders_customer_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1
      FROM pedidos existing
      WHERE existing.observacoes = CONCAT(
          'DADO FICTICIO - NAO E VENDA REAL. DEMO-ORDERS-',
          LPAD(seed_orders.order_number, 3, '0')
      )
  );

INSERT INTO itens_pedido (
    pedido_id,
    produto_id,
    nome_produto_snapshot,
    preco_unitario_snapshot,
    quantidade,
    subtotal
)
WITH RECURSIVE sequence_numbers (order_number) AS (
    SELECT 1
    UNION ALL
    SELECT order_number + 1
    FROM sequence_numbers
    WHERE order_number < 100
),
available_products AS (
    SELECT id,
           nome,
           preco,
           ROW_NUMBER() OVER (ORDER BY id) AS product_number,
           COUNT(*) OVER () AS product_count
    FROM produtos
    WHERE disponivel = TRUE
      AND nome <> 'Combo Casal Fitness'
),
seed_orders AS (
    SELECT sequence_numbers.order_number,
           product.id AS product_id,
           product.nome AS product_name,
           product.preco AS unit_price,
           GREATEST(1, FLOOR((10000.00 - 6.00) / product.preco)) AS quantity
    FROM sequence_numbers
    JOIN available_products product
      ON product.product_number =
         MOD(sequence_numbers.order_number - 1, product.product_count) + 1
)
SELECT order_record.id,
       product.id,
       product.nome,
       seed_orders.unit_price,
       seed_orders.quantity,
       ROUND(seed_orders.unit_price * seed_orders.quantity, 2)
FROM seed_orders
JOIN pedidos order_record
  ON order_record.observacoes = CONCAT(
      'DADO FICTICIO - NAO E VENDA REAL. DEMO-ORDERS-',
      LPAD(seed_orders.order_number, 3, '0')
  )
JOIN produtos product ON product.id = seed_orders.product_id
WHERE NOT EXISTS (
    SELECT 1
    FROM itens_pedido existing
    WHERE existing.pedido_id = order_record.id
      AND existing.produto_id = product.id
);

COMMIT;
