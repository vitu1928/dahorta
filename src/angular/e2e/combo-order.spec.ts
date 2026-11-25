import { expect, test, type Page } from '@playwright/test';

const apiPrefix = '/api/v1';

interface ProductApi {
  id: number;
  nome: string;
  descricao: string;
  imagem: string;
  categoria: string;
  preco: number;
  disponivel: boolean;
  tempoPreparo: number;
  alergicos: string[];
  ingredientes: { insumoId: number; nome?: string; unidade?: string; quantidade: number }[];
  comboSlots?: { id: string; name: string; type: 'selectable' | 'fixed'; products: string[] }[];
}

interface OrderRequest {
  itens: { produtoId: number; quantidade: number; selecoesCombo: { slotId: string; produtoId: number }[] }[];
  metodoPagamento: string;
  enderecoEntrega: Record<string, string | null>;
  observacoes: string | null;
  cupomCodigo: string | null;
}

interface MockApiState {
  products: ProductApi[];
  nextProductId: number;
  submittedOrder?: OrderRequest;
}

async function installApiMocks(page: Page, role: 'ADMIN' | 'CLIENTE', state: MockApiState): Promise<void> {
  await page.route('**/api/v1/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.split(apiPrefix)[1] ?? '';
    const method = request.method();
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body });

    if (method === 'GET' && path === '/usuarios/me') {
      return json({
        id: role === 'ADMIN' ? 1 : 2,
        nome: role === 'ADMIN' ? 'Responsável E2E' : 'Cliente E2E',
        email: role === 'ADMIN' ? 'owner@example.test' : 'customer@example.test',
        telefone: null,
        perfil: role
      });
    }
    if (method === 'GET' && (path === '/admin/produtos' || path === '/produtos')) {
      return json(state.products);
    }
    if (method === 'POST' && path === '/admin/produtos') {
      const requestProduct = request.postDataJSON() as Omit<ProductApi, 'id'>;
      const savedProduct: ProductApi = {
        ...requestProduct,
        id: state.nextProductId++,
        ingredientes: requestProduct.ingredientes ?? []
      };
      state.products.push(savedProduct);
      return json(savedProduct, 201);
    }
    if (method === 'GET' && path === '/categorias') {
      return json([{ id: 'e2e', name: 'E2E', icon: '' }]);
    }
    if (method === 'GET' && path === '/prato-do-dia') {
      return json({});
    }
    if (method === 'GET' && path === '/restaurante') {
      return json({ aberto: true });
    }
    if (method === 'GET' && path === '/restaurante/detalhes') {
      return json({ minOrder: 0, deliveryFee: 6, priceValidityDays: 60 });
    }
    if (method === 'GET' && path === '/cupons') {
      return json([]);
    }
    if (method === 'GET' && path === '/enderecos') {
      return json([]);
    }
    if (method === 'GET' && path === '/pedidos') {
      return json([]);
    }
    if (method === 'POST' && path === '/pedidos') {
      const orderRequest = request.postDataJSON() as OrderRequest;
      state.submittedOrder = orderRequest;
      const items = orderRequest.itens.map(item => {
        const product = state.products.find(candidate => candidate.id === item.produtoId)!;
        const selections = item.selecoesCombo.map(selection => {
          const slot = product.comboSlots?.find(candidate => candidate.id === selection.slotId);
          const selectedProduct = state.products.find(candidate => candidate.id === selection.produtoId)!;
          return {
            ...selection,
            slotNome: slot?.name ?? '',
            nomeProduto: selectedProduct.nome
          };
        });
        return {
          nomeProduto: product.nome,
          precoUnitario: product.preco,
          quantidade: item.quantidade,
          subtotal: product.preco * item.quantidade,
          produtoId: product.id,
          imagem: product.imagem,
          selecoesCombo: selections
        };
      });
      const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
      return json({
        id: 501,
        clienteId: 2,
        clienteNome: 'Cliente E2E',
        motoboyId: null,
        motoboyNome: null,
        status: 'RECEBIDO',
        metodoPagamento: orderRequest.metodoPagamento,
        enderecoEntrega: orderRequest.enderecoEntrega,
        itens: items,
        subtotal,
        taxaEntrega: 6,
        desconto: 0,
        cupomCodigo: null,
        total: subtotal + 6,
        observacoes: null,
        criadoEm: new Date().toISOString(),
        atualizadoEm: new Date().toISOString(),
        codigoEntrega: null
      }, 201);
    }
    if (method === 'GET') {
      return json([]);
    }
    return json({ message: 'Unexpected request in combo E2E test' }, 501);
  });
}

test('creates a combo, keeps distinct selections in separate cart lines, and submits both choices', async ({
  browser,
  page
}) => {
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
  const productAName = `E2E Opção A ${suffix}`;
  const productBName = `E2E Opção B ${suffix}`;
  const comboName = `E2E Combo ${suffix}`;
  const state: MockApiState = {
    nextProductId: 3,
    products: [productAName, productBName].map((nome, index) => ({
      id: index + 1,
      nome,
      descricao: 'Opção auxiliar para o teste.',
      imagem: '',
      categoria: 'e2e',
      preco: 10,
      disponivel: true,
      tempoPreparo: 5,
      alergicos: [],
      ingredientes: [],
      comboSlots: []
    }))
  };

  await installApiMocks(page, 'ADMIN', state);
  await page.addInitScript(() => localStorage.setItem('dahorta_access_token', 'owner-e2e-token'));
  await page.goto('/owner/menu');
  await page.getByRole('button', { name: 'Combos', exact: true }).click();
  await page.getByRole('button', { name: 'Novo Combo' }).click();
  await page.getByLabel('Nome do Combo').fill(comboName);
  await page.getByLabel('Preço Especial do Combo').fill('10000');
  await page.getByRole('button', { name: '+ Adicionar Slot' }).click();
  await page.getByRole('button', { name: '+ Adicionar Slot' }).click();

  const slotEditors = page.locator('[data-testid="combo-slot-editor"]');
  await expect(slotEditors).toHaveCount(2);
  await slotEditors.nth(0).locator('input[placeholder*="Nome do Slot"]').fill('Escolha A');
  await slotEditors.nth(1).locator('input[placeholder*="Nome do Slot"]').fill('Escolha B');
  await expect(slotEditors.nth(0).locator('[data-product-id="1"]')).toBeVisible();
  await slotEditors.nth(0).locator('[data-product-id="1"]').click();
  await slotEditors.nth(0).locator('[data-product-id="2"]').click();
  await slotEditors.nth(1).locator('[data-product-id="1"]').click();
  await slotEditors.nth(1).locator('[data-product-id="2"]').click();

  const comboSaveResponse = page.waitForResponse(response =>
    response.url().endsWith('/admin/produtos') && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Salvar Combo' }).click();
  const savedCombo = await comboSaveResponse;
  expect(savedCombo.status()).toBe(201);
  const combo = await savedCombo.json() as ProductApi;
  expect(combo.comboSlots).toHaveLength(2);

  const customerContext = await browser.newContext();
  try {
    const customerPage = await customerContext.newPage();
    await installApiMocks(customerPage, 'CLIENTE', state);
    await customerPage.addInitScript(() => localStorage.setItem('dahorta_access_token', 'customer-e2e-token'));
    await customerPage.goto('/customer/menu');
    await customerPage.getByPlaceholder('O que vamos comer hoje?').fill(comboName);
    const comboCard = customerPage.locator('app-product-card').filter({ hasText: comboName });
    await expect(comboCard).toHaveCount(1);

    const [slotA, slotB] = combo.comboSlots!;
    await comboCard.click();
    await customerPage.locator(`[data-testid="combo-option"][data-slot-id="${slotA.id}"][data-product-id="1"]`).click();
    await customerPage.getByText(slotB.name, { exact: true }).click();
    await customerPage.locator(`[data-testid="combo-option"][data-slot-id="${slotB.id}"][data-product-id="2"]`).click();
    await customerPage.getByRole('button', { name: /Adicionar/ }).click();

    await comboCard.click();
    await customerPage.locator(`[data-testid="combo-option"][data-slot-id="${slotA.id}"][data-product-id="2"]`).click();
    await customerPage.getByText(slotB.name, { exact: true }).click();
    await customerPage.locator(`[data-testid="combo-option"][data-slot-id="${slotB.id}"][data-product-id="1"]`).click();
    await customerPage.getByRole('button', { name: /Adicionar/ }).click();

    await customerPage.getByRole('button', { name: /Ver Carrinho/ }).click();
    await expect(customerPage).toHaveURL(/\/customer\/cart$/);
    const cartLines = customerPage.locator('[data-testid="cart-line"]');
    await expect(cartLines).toHaveCount(2);
    await expect(cartLines.nth(0)).toContainText('Escolha A');
    await expect(cartLines.nth(0)).toContainText(productAName);
    await expect(cartLines.nth(0)).toContainText(productBName);
    await expect(cartLines.nth(1)).toContainText('Escolha A');
    await expect(cartLines.nth(1)).toContainText(productBName);

    await customerPage.getByRole('button', { name: /Finalizar Pedido/ }).click();
    await customerPage.getByPlaceholder('Rua das Flores').fill('Rua do Teste');
    await customerPage.getByPlaceholder('123').fill('10');
    await customerPage.getByPlaceholder('Jardim Paulista').fill('Centro');
    await customerPage.getByPlaceholder('São Paulo').fill('São Paulo');
    await customerPage.getByRole('button', { name: 'Continuar para Pagamento' }).click();
    await customerPage.getByRole('button', { name: 'Revisar Pedido' }).click();

    const orderResponse = customerPage.waitForResponse(response =>
      response.url().endsWith('/pedidos') && response.request().method() === 'POST'
    );
    await customerPage.getByRole('button', { name: /Confirmar Pedido/ }).click();
    const response = await orderResponse;
    expect(response.status()).toBe(201);
    expect(state.submittedOrder?.itens).toHaveLength(2);
    expect(state.submittedOrder?.itens[0].selecoesCombo.map(item => item.produtoId)).toEqual([1, 2]);
    expect(state.submittedOrder?.itens[1].selecoesCombo.map(item => item.produtoId)).toEqual([2, 1]);
  } finally {
    await customerContext.close().catch(() => undefined);
  }
});
