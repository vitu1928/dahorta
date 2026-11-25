import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductsService } from '../../customer/data-access/products.service';
import { OwnerService } from '../data-access/owner.service';
import { Product, TechnicalSheet, TechnicalSheetIngredient, InsumoUnit, ComboSlot } from '../data-access/owner.models';
import { ALLERGEN_TYPES } from '../../customer/data-access/customer.models';
import { BrlInputDirective } from '../../../shared/ui/brl-input.directive';

const DAYS_OF_WEEK = [
  { id: 0, name: "Domingo" },
  { id: 1, name: "Segunda-feira" },
  { id: 2, name: "Terça-feira" },
  { id: 3, name: "Quarta-feira" },
  { id: 4, name: "Quinta-feira" },
  { id: 5, name: "Sexta-feira" },
  { id: 6, name: "Sábado" },
];

@Component({
  selector: 'app-menu-management',
  standalone: true,
  imports: [CommonModule, FormsModule, BrlInputDirective],
  template: `
    <div class="p-6 lg:p-8 space-y-6 text-foreground font-sans bg-background">
      <!-- ── Main View ── -->
      <ng-container *ngIf="!showForm() && !showComboModal()">
        <!-- Header -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <p class="overline-label mb-2 text-[#E9C46A]" style="font-weight: 700; letter-spacing: 0.1em">Gestão de Cardápio</p>
            <h1 class="display-heading text-foreground text-3xl font-extrabold" style="font-family: 'Space Grotesk', sans-serif">Cardápio</h1>
            <p class="text-muted-foreground text-xs mt-1">Configure seus produtos, preços, pratos do dia e combos.</p>
          </div>
          <div *ngIf="activeTab() === 'menu'">
            <button 
              (click)="openCreateForm()"
              class="flex items-center gap-2 px-6 py-3 rounded-xl transition-all"
              style="background: var(--primary); color: white; border: none; cursor: pointer; font-size: 14px; font-weight: 600; box-shadow: var(--shadow-default);"
              onmouseenter="this.style.transform = 'translateY(-1px)'"
              onmouseleave="this.style.transform = 'translateY(0)'"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/></svg>
              Novo Produto
            </button>
          </div>
          <div *ngIf="activeTab() === 'combos'">
            <button 
              (click)="openCreateCombo()"
              class="flex items-center gap-2 px-6 py-3 rounded-xl transition-all"
              style="background: var(--primary); color: white; border: none; cursor: pointer; font-size: 14px; font-weight: 600; box-shadow: var(--shadow-default);"
              onmouseenter="this.style.transform = 'translateY(-1px)'"
              onmouseleave="this.style.transform = 'translateY(0)'"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/></svg>
              Novo Combo
            </button>
          </div>
        </div>

        <!-- Tabs -->
        <div class="flex gap-6 border-b border-border pb-0">
          <button 
            *ngFor="let tab of tabs"
            (click)="activeTab.set(tab.id)"
            class="pb-3 px-1 text-xs font-bold transition-all relative"
            [style.color]="activeTab() === tab.id ? 'var(--primary)' : 'var(--muted-foreground)'"
            style="cursor: pointer; background: none; border: none;"
          >
            {{ tab.label }}
            <div *ngIf="activeTab() === tab.id" class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style="background: var(--primary);"></div>
          </button>
        </div>

        <!-- ── TAB: MENU LIST ── -->
        <div *ngIf="activeTab() === 'menu'" class="space-y-6">
          <!-- Filters -->
          <div class="flex flex-col sm:flex-row gap-4">
            <div class="relative flex-1">
              <svg class="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/></svg>
              <input 
                [ngModel]="searchQuery()" 
                (ngModelChange)="searchQuery.set($event)" 
                placeholder="Buscar no cardápio..."
                class="w-full pl-11 pr-4 py-3 rounded-xl outline-none bg-white border border-border text-foreground focus:border-primary text-xs"
              />
            </div>
            <div class="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
              <button 
                (click)="selectedCategory.set('all')"
                class="px-4 py-2 rounded-xl text-xs font-bold transition-all flex-shrink-0"
                [style.background]="selectedCategory() === 'all' ? 'var(--primary)' : 'var(--muted)'"
                [style.color]="selectedCategory() === 'all' ? 'white' : 'var(--muted-foreground)'"
                style="border: none; cursor: pointer;"
              >
                Todos
              </button>
              <button 
                *ngFor="let cat of categories()"
                (click)="selectedCategory.set(cat.id)"
                class="px-4 py-2 rounded-xl text-xs font-bold transition-all flex-shrink-0"
                [style.background]="selectedCategory() === cat.id ? 'var(--primary)' : 'var(--muted)'"
                [style.color]="selectedCategory() === cat.id ? 'white' : 'var(--muted-foreground)'"
                style="border: none; cursor: pointer;"
              >
                {{ cat.name }}
              </button>
            </div>
          </div>

          <!-- Products Grid -->
          <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            <div 
              *ngFor="let product of filteredProducts()"
              (click)="openEditForm(product)"
              class="group relative rounded-2xl overflow-hidden transition-all hover:shadow-lg cursor-pointer bg-card border border-border"
            >
              <!-- Image -->
              <div class="aspect-[4/3] relative overflow-hidden bg-black/20">
                <img 
                  [src]="product.image" 
                  [alt]="product.name" 
                  class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
                />
                <!-- Badges -->
                <div class="absolute top-3 left-3 flex gap-2">
                  <div *ngIf="product.featured" class="px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider bg-[#E9C46A] text-[#1F1F1F]">Destaque</div>
                  <div class="px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider text-white" [style.background]="product.available ? 'var(--success)' : 'var(--destructive)'">
                    {{ product.available ? 'Ativo' : 'Pausado' }}
                  </div>
                </div>
                <fieldset class="space-y-2">
                  <legend class="text-xs font-bold text-muted-foreground">Alergênicos</legend>
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <label *ngFor="let allergen of allergenOptions" class="flex items-center gap-2 text-xs text-foreground">
                      <input type="checkbox" [checked]="formState.allergens.includes(allergen)" (change)="toggleAllergen(allergen)" />
                      {{ allergen }}
                    </label>
                  </div>
                </fieldset>
              </div>

              <!-- Product Details -->
              <div class="p-4 space-y-2">
                <h4 class="text-sm font-bold text-foreground leading-tight line-clamp-1">{{ product.name }}</h4>
                <p class="text-[10px] text-muted-foreground line-clamp-2 h-7 leading-relaxed">{{ product.description }}</p>
                <div class="flex items-center justify-between pt-1 border-t border-border">
                  <span class="text-sm font-extrabold text-foreground">{{ formatCurrency(product.price) }}</span>
                  
                  <!-- Margin calculation -->
                  <div *ngIf="getProductMargin(product) as margin" class="text-[10px] font-bold" [style.color]="margin.color">
                    {{ margin.pct }}% Margem
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ── TAB: PRATO DO DIA ── -->
        <div *ngIf="activeTab() === 'plateOfDay'" class="max-w-xl space-y-4">
          <div 
            *ngFor="let day of weekDays" 
            class="flex items-center gap-4 p-4 rounded-xl bg-card border border-border"
          >
            <div class="w-32 flex-shrink-0">
              <span class="font-bold text-xs text-foreground/80">{{ day.name }}</span>
            </div>
            <div class="flex-1 relative">
              <button
                type="button"
                (click)="togglePlateOptions(day.id)"
                [attr.aria-expanded]="openPlateDayId() === day.id"
                class="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white border border-border text-left text-xs font-semibold text-foreground hover:border-primary transition-colors"
              >
                <span class="min-w-0 flex items-center gap-3">
                  <img
                    *ngIf="getProductImage(plateOfDayConfig()[day.id]); else emptyPlateImage"
                    [src]="getProductImage(plateOfDayConfig()[day.id])"
                    alt=""
                    class="w-9 h-9 rounded-lg object-cover border border-border bg-muted flex-shrink-0"
                  />
                  <ng-template #emptyPlateImage>
                    <span class="w-9 h-9 rounded-lg border border-dashed border-border bg-muted flex items-center justify-center text-muted-foreground flex-shrink-0">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
                    </span>
                  </ng-template>
                  <span class="truncate">{{ getProductName(plateOfDayConfig()[day.id]) || 'Selecionar prato ou combo' }}</span>
                </span>
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" [style.transform]="openPlateDayId() === day.id ? 'rotate(180deg)' : 'none'" class="flex-shrink-0 transition-transform"><polyline points="6 9 12 15 18 9"/></svg>
              </button>
              <div
                *ngIf="openPlateDayId() === day.id"
                class="absolute z-30 left-0 right-0 bottom-full mb-2 max-h-72 overflow-y-auto rounded-xl border border-border bg-white p-2 shadow-xl"
                role="listbox"
              >
                <button
                  *ngFor="let p of availableMenuProducts()"
                  type="button"
                  role="option"
                  [attr.aria-selected]="plateOfDayConfig()[day.id] === p.id"
                  (click)="selectPlateOfDay(day.id, p.id)"
                  class="w-full flex items-center gap-3 p-2 rounded-lg text-left hover:bg-muted transition-colors"
                  [style.background]="plateOfDayConfig()[day.id] === p.id ? 'rgba(76,124,89,0.1)' : 'transparent'"
                >
                  <img [src]="p.image || '/assets/hero.png'" [alt]="p.name" class="w-11 h-11 rounded-lg object-cover border border-border flex-shrink-0" />
                  <span class="min-w-0 flex-1">
                    <span class="block truncate text-xs font-bold text-foreground">{{ p.name }}</span>
                    <span class="block text-[10px] text-muted-foreground">{{ p.isCombo ? 'Combo' : 'Prato' }} · {{ formatCurrency(p.price) }}</span>
                  </span>
                  <svg *ngIf="plateOfDayConfig()[day.id] === p.id" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" class="text-primary flex-shrink-0"><polyline points="20 6 9 17 4 12"/></svg>
                </button>
                <p *ngIf="availableMenuProducts().length === 0" class="px-3 py-5 text-center text-xs text-muted-foreground">Nenhum item disponível.</p>
              </div>
            </div>
            
          </div>
        </div>

        <!-- ── TAB: COMBOS ── -->
        <div *ngIf="activeTab() === 'combos'" class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          <div 
            *ngFor="let product of comboProducts()"
            (click)="openEditCombo(product)"
            class="group relative rounded-2xl overflow-hidden transition-all hover:shadow-lg cursor-pointer bg-card border border-border"
          >
            <!-- Image -->
            <div class="aspect-[4/3] relative overflow-hidden bg-black/20">
              <img 
                [src]="product.image || '/assets/hero.png'" 
                [alt]="product.name" 
                class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
              />
              <div class="absolute top-3 left-3">
                <div class="px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider bg-primary text-white">Combo</div>
              </div>
            </div>

            <!-- Combo Details -->
            <div class="p-4 space-y-2">
              <h4 class="text-sm font-bold text-foreground leading-tight line-clamp-1">{{ product.name }}</h4>
              <p class="text-[10px] text-muted-foreground line-clamp-2 h-7 leading-relaxed">{{ product.description }}</p>
              <div class="flex items-center justify-between pt-1 border-t border-border">
                <span class="text-sm font-extrabold text-foreground">{{ formatCurrency(product.price) }}</span>
                <span class="text-[9px] text-muted-foreground font-bold">{{ product.comboSlots?.length || 0 }} Slots</span>
              </div>
            </div>
          </div>
          
          <div *ngIf="comboProducts().length === 0" class="col-span-full py-16 text-center text-muted-foreground">
            Nenhum combo cadastrado ainda.
          </div>
        </div>
      </ng-container>

      <!-- ── VIEW: PRODUCT FORM (EDIT / CREATE) ── -->
      <div *ngIf="showForm()" class="space-y-6">
        <!-- Form Header -->
        <div class="flex items-center justify-between pb-4 border-b border-border">
          <div class="flex items-center gap-3">
            <button 
              (click)="closeForm()"
              class="w-9 h-9 rounded-xl flex items-center justify-center bg-muted border border-border text-muted-foreground hover:bg-muted/80 cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="19" x2="5" y1="12" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
            </button>
            <div>
              <h2 class="text-lg font-bold text-foreground">{{ editProduct() ? 'Editar Produto' : 'Novo Produto' }}</h2>
              <p class="text-[10px] text-muted-foreground">Ficha Técnica Integrada</p>
            </div>
          </div>
          
          <div class="flex items-center gap-3">
            <button 
              *ngIf="editProduct()"
              (click)="deleteConfirm.set(true)"
              class="px-4 py-2 rounded-xl text-xs font-bold text-destructive bg-destructive/10 border border-destructive/20 cursor-pointer"
            >
              Excluir
            </button>
            <button 
              (click)="saveProduct()"
              class="px-5 py-2.5 rounded-xl font-bold text-xs text-white border-none cursor-pointer"
              style="background: var(--primary); shadow: var(--shadow-default);"
            >
              Salvar
            </button>
          </div>
        </div>

        <!-- Confirm Delete Dialog -->
        <div *ngIf="deleteConfirm()" class="p-4 rounded-xl border border-destructive bg-destructive/5 text-xs text-foreground flex items-center justify-between gap-4">
          <div class="flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            <span>Deseja realmente deletar este produto do cardápio? Esta ação não pode ser desfeita.</span>
          </div>
          <div class="flex items-center gap-2 flex-shrink-0">
            <button (click)="deleteConfirm.set(false)" class="px-3 py-1.5 rounded-lg bg-muted border border-border text-foreground font-bold cursor-pointer hover:bg-muted/80">Cancelar</button>
            <button (click)="executeDeleteProduct()" class="px-3 py-1.5 rounded-lg bg-destructive text-white font-bold cursor-pointer border-none">Sim, Excluir</button>
          </div>
        </div>

        <!-- Form Body -->
        <div class="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          <!-- Left: Product details + ingredients -->
          <div class="xl:col-span-2 space-y-6">
            <!-- General Info Card -->
            <div class="p-6 rounded-2xl bg-card border border-border space-y-4">
              <h3 class="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                <span class="text-primary font-black">■</span> Informações Gerais
              </h3>
              
              <!-- Image Preview -->
              <div *ngIf="formState.image" class="relative w-full h-44 rounded-xl overflow-hidden border border-border bg-muted/30">
                <img [src]="formState.image" alt="preview" class="w-full h-full object-cover" />
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div class="space-y-1">
                  <label class="text-xs font-bold text-muted-foreground">Nome do Produto *</label>
                  <input [(ngModel)]="formState.name" required class="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-foreground outline-none focus:border-primary text-sm" />
                </div>
                <div class="space-y-1">
                  <label class="text-xs font-bold text-muted-foreground">Nome Interno (Código)</label>
                  <input [(ngModel)]="formState.internalName" class="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-foreground outline-none focus:border-primary text-sm" placeholder="BOWL-PROT-01" />
                </div>
              </div>

              <div class="space-y-1">
                <label class="text-xs font-bold text-muted-foreground">URL da Imagem</label>
                <div class="relative">
                  <input [(ngModel)]="formState.image" class="w-full pl-4 pr-12 py-2.5 rounded-xl border border-border bg-white text-foreground outline-none focus:border-primary text-sm" />
                  <button type="button" (click)="productImageFile.click()" title="Selecionar arquivo de imagem" class="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground hover:text-primary cursor-pointer">
                    <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
                  </button>
                  <input #productImageFile type="file" accept="image/jpeg,image/png,image/webp" class="hidden" (change)="onImageSelected($event, 'product')" />
                </div>
                <p *ngIf="imageError()" class="text-[10px] text-destructive">{{ imageError() }}</p>
              </div>

              <div class="space-y-1">
                <label class="text-xs font-bold text-muted-foreground">Descrição</label>
                <textarea [(ngModel)]="formState.description" rows="3" class="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-foreground outline-none focus:border-primary text-sm resize-none"></textarea>
              </div>

              <div class="grid grid-cols-3 gap-4">
                <div class="space-y-1">
                  <label class="text-xs font-bold text-muted-foreground">Categoria</label>
                  <select [(ngModel)]="formState.category" class="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-foreground outline-none focus:border-primary text-xs font-semibold">
                    <option *ngFor="let cat of categories()" [value]="cat.id">{{ cat.name }}</option>
                  </select>
                </div>
                <div class="space-y-1">
                  <label class="text-xs font-bold text-muted-foreground">Preço de Venda (R$)</label>
                  <input brlInput type="text" inputmode="decimal" [ngModel]="formState.price" (ngModelChange)="onPriceChange($event)" class="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-foreground outline-none focus:border-primary text-sm font-bold" />
                </div>
                <div class="space-y-1">
                  <label class="text-xs font-bold text-muted-foreground">Margem Alvo (%)</label>
                  <input type="number" [ngModel]="formState.desiredMargin" (ngModelChange)="onMarginChange($event)" class="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-foreground outline-none focus:border-primary text-sm" />
                </div>
              </div>

              <div class="grid grid-cols-2 gap-4">
                <div class="space-y-1">
                  <label class="text-xs font-bold text-muted-foreground">Preparo (minutos)</label>
                  <input type="number" min="1" max="300" [(ngModel)]="formState.prepTime" class="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-foreground outline-none focus:border-primary text-sm" />
                </div>
                <div class="flex items-end h-full">
                  <div class="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-muted border border-border">
                    <span class="text-xs font-bold text-foreground">Disponível p/ venda</span>
                    <button 
                      type="button" 
                      (click)="formState.available = !formState.available"
                      class="flex items-center text-xs font-bold bg-transparent border-none cursor-pointer"
                      [style.color]="formState.available ? 'var(--success)' : 'var(--border)'"
                    >
                      <svg *ngIf="formState.available" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="20" height="12" x="2" y="6" rx="6" ry="6"/><circle cx="16" cy="12" r="4" fill="currentColor"/></svg>
                      <svg *ngIf="!formState.available" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="20" height="12" x="2" y="6" rx="6" ry="6"/><circle cx="8" cy="12" r="4" fill="currentColor"/></svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <!-- Ficha Técnica Card -->
            <div class="p-6 rounded-2xl bg-card border border-border space-y-4">
              <div class="flex items-center justify-between border-b border-border pb-3">
                <h3 class="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                  <span class="text-primary font-black">■</span> Ingredientes (Ficha Técnica)
                </h3>
                <button 
                  type="button" 
                  (click)="addIngredient()"
                  class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-primary bg-primary/10 text-primary cursor-pointer hover:bg-primary/20"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/></svg>
                  Adicionar
                </button>
              </div>

              <!-- Table -->
              <div class="overflow-x-auto">
                <table class="w-full text-xs" style="min-width: 500px;">
                  <thead>
                    <tr class="border-b border-border text-muted-foreground text-[10px] uppercase font-bold tracking-wider">
                      <th class="text-left py-2">Ingrediente</th>
                      <th class="text-center py-2 w-16">Qtd</th>
                      <th class="text-left py-2 w-20">Unidade</th>
                      <th class="text-right py-2 w-20">Unitário</th>
                      <th class="text-right py-2 w-20">Total</th>
                      <th class="py-2 w-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr *ngFor="let ing of formIngredients" class="border-b border-border py-1">
                      <td class="py-2">
                        <select [(ngModel)]="ing.insumoId" class="px-2 py-1.5 rounded bg-white border border-border text-foreground w-full outline-none text-xs">
                          <option value="">Selecione...</option>
                          <option *ngFor="let i of insumos()" [value]="i.id">{{ i.name }}</option>
                        </select>
                      </td>
                      <td class="py-2 px-1">
                        <input type="number" [(ngModel)]="ing.quantity" class="px-1 py-1.5 rounded bg-white border border-border text-center text-foreground w-full outline-none text-xs" />
                      </td>
                      <td class="py-2 px-1">
                        <select [(ngModel)]="ing.unit" class="px-1 py-1.5 rounded bg-white border border-border text-foreground w-full outline-none text-xs">
                          <option *ngFor="let u of units" [value]="u">{{ u }}</option>
                        </select>
                      </td>
                      <td class="text-right py-2 text-muted-foreground">
                        {{ formatCurrency(getIngredientCost(ing).unitPrice) }}
                      </td>
                      <td class="text-right py-2 font-bold text-[#d4745f]">
                        {{ formatCurrency(getIngredientCost(ing).total) }}
                      </td>
                      <td class="text-center py-2">
                        <button 
                          (click)="removeIngredient(ing.id)"
                          class="p-1 rounded text-destructive hover:bg-destructive/10 border-none bg-transparent cursor-pointer"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
                        </button>
                      </td>
                    </tr>
                    <tr *ngIf="formIngredients.length === 0">
                      <td colspan="6" class="text-center py-6 text-muted-foreground/50 italic">Nenhum ingrediente vinculado a este produto</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <!-- Right: Calculator Panel -->
          <div class="space-y-6">
            <div class="p-5 rounded-2xl bg-card border border-border space-y-4">
              <h3 class="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                Calculadora de Margem
              </h3>
              
              <div class="space-y-3.5 text-xs font-medium">
                <div class="flex justify-between items-center py-1.5 border-b border-border">
                  <span class="text-muted-foreground">Custo Total Receita:</span>
                  <span class="font-extrabold text-foreground">{{ formatCurrency(calculatorState().totalCost) }}</span>
                </div>
                <div class="flex justify-between items-center py-1.5 border-b border-border">
                  <span class="text-muted-foreground">Preço Sugerido ({{ formState.desiredMargin }}% margem):</span>
                  <span class="font-bold text-primary">{{ formatCurrency(calculatorState().suggestedPrice) }}</span>
                </div>
                <div class="flex justify-between items-center py-1.5 border-b border-border">
                  <span class="text-muted-foreground">Preço de Venda Definido:</span>
                  <span class="font-extrabold text-foreground">{{ formatCurrency(formState.price) }}</span>
                </div>
                <div class="flex justify-between items-center py-1.5 border-b border-border">
                  <span class="text-muted-foreground">Margem Real Calculada:</span>
                  <span class="font-extrabold" [style.color]="calculatorState().marginColor">
                    {{ calculatorState().realMargin.toFixed(1) }}%
                  </span>
                </div>
                <div class="flex justify-between items-center py-1.5">
                  <span class="text-muted-foreground">Lucro Estimado/Venda:</span>
                  <span class="font-extrabold text-foreground">{{ formatCurrency(calculatorState().profit) }}</span>
                </div>

                <div 
                  *ngIf="calculatorState().realMargin > 0"
                  class="p-3 rounded-xl flex items-center gap-2 text-[10px] font-bold"
                  [style.background]="calculatorState().marginColor + '12'"
                  [style.border]="'1px solid ' + calculatorState().marginColor + '20'"
                  [style.color]="calculatorState().marginColor"
                >
                  <div class="w-1.5 h-1.5 rounded-full" [style.background]="calculatorState().marginColor"></div>
                  <span>{{ calculatorState().marginLabel }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ── VIEW: COMBO MODAL (EDIT / CREATE) ── -->
      <div *ngIf="showComboModal()" class="space-y-6">
        <!-- Header -->
        <div class="flex items-center justify-between pb-4 border-b border-border">
          <div class="flex items-center gap-3">
            <button 
              (click)="closeCombo()"
              class="w-9 h-9 rounded-xl flex items-center justify-center bg-muted border border-border text-muted-foreground hover:bg-muted/80 cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="19" x2="5" y1="12" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
            </button>
            <h2 class="text-lg font-bold text-foreground">{{ editCombo() ? 'Editar Combo' : 'Novo Combo' }}</h2>
          </div>
          
          <div class="flex items-center gap-3">
            <button 
              *ngIf="editCombo()"
              (click)="deleteConfirmCombo.set(true)"
              class="px-4 py-2 rounded-xl text-xs font-bold text-destructive bg-destructive/10 border border-destructive/20 cursor-pointer"
            >
              Excluir
            </button>
            <button 
              (click)="saveCombo()"
              [disabled]="comboSaving()"
              class="px-5 py-2.5 rounded-xl font-bold text-xs text-white border-none cursor-pointer"
              style="background: var(--primary);"
            >
              {{ comboSaving() ? 'Salvando...' : 'Salvar Combo' }}
            </button>
          </div>
          <p *ngIf="comboError()" class="mt-3 text-xs font-semibold text-destructive">{{ comboError() }}</p>
        </div>

        <!-- Confirm Delete Combo Dialog -->
        <div *ngIf="deleteConfirmCombo()" class="p-4 rounded-xl border border-destructive bg-destructive/5 text-xs text-foreground flex items-center justify-between gap-4">
          <div class="flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            <span>Deseja realmente deletar este combo do cardápio?</span>
          </div>
          <div class="flex items-center gap-2 flex-shrink-0">
            <button (click)="deleteConfirmCombo.set(false)" class="px-3 py-1.5 rounded-lg bg-muted border border-border text-foreground font-bold cursor-pointer hover:bg-muted/80">Cancelar</button>
            <button (click)="executeDeleteCombo()" [disabled]="comboSaving()" class="px-3 py-1.5 rounded-lg bg-destructive text-white font-bold cursor-pointer border-none">Sim, Excluir</button>
          </div>
        </div>

        <!-- Combo Body -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
          <!-- Left: Combo Meta -->
          <div class="p-6 rounded-2xl bg-card border border-border space-y-4">
            <h3 class="text-xs font-bold text-foreground uppercase tracking-wider">Dados do Combo</h3>
            <div class="space-y-4">
              <div class="space-y-1">
                <label class="text-xs font-bold text-muted-foreground">Nome do Combo</label>
                <input aria-label="Nome do Combo" [(ngModel)]="comboState.name" class="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-foreground outline-none focus:border-primary text-sm" />
              </div>
              <div class="space-y-1">
                <label class="text-xs font-bold text-muted-foreground">Preço Especial (R$)</label>
                <input aria-label="Preço Especial do Combo" brlInput type="text" inputmode="decimal" [(ngModel)]="comboState.price" class="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-foreground outline-none focus:border-primary text-sm font-bold" />
              </div>
              <div class="space-y-1">
                <label class="text-xs font-bold text-muted-foreground">URL Imagem</label>
                <div class="relative">
                  <input [(ngModel)]="comboState.image" class="w-full pl-4 pr-12 py-2.5 rounded-xl border border-border bg-white text-foreground outline-none focus:border-primary text-sm" />
                  <button type="button" (click)="comboImageFile.click()" title="Selecionar arquivo de imagem" class="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground hover:text-primary cursor-pointer">
                    <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
                  </button>
                  <input #comboImageFile type="file" accept="image/jpeg,image/png,image/webp" class="hidden" (change)="onImageSelected($event, 'combo')" />
                </div>
                <p *ngIf="imageError()" class="text-[10px] text-destructive">{{ imageError() }}</p>
              </div>
              <div class="space-y-1">
                <label class="text-xs font-bold text-muted-foreground">Descrição do Combo</label>
                <textarea [(ngModel)]="comboState.description" rows="3" class="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-foreground outline-none focus:border-primary text-sm resize-none"></textarea>
              </div>
            </div>
          </div>

          <!-- Center/Right: Combo Slots Config -->
          <div class="md:col-span-2 space-y-6">
            <div class="flex justify-between items-center">
              <h3 class="text-sm font-bold text-foreground">Configuração de Slots</h3>
              <button 
                (click)="addComboSlot()"
                class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-primary bg-primary/10 text-primary cursor-pointer hover:bg-primary/20"
              >
                + Adicionar Slot
              </button>
            </div>

            <div class="space-y-6">
              <div *ngFor="let slot of comboSlots" data-testid="combo-slot-editor" class="bg-card border border-border rounded-2xl p-5 space-y-4">
                <div class="flex justify-between items-center border-b border-border pb-3">
                  <input 
                    [(ngModel)]="slot.name" 
                    placeholder="Nome do Slot (ex: Seleção de Bebida)"
                    class="font-bold text-sm bg-transparent border-none outline-none text-foreground focus:text-[#4C7C59] transition-colors"
                  />
                  <button (click)="removeComboSlot(slot.id)" class="text-destructive hover:bg-destructive/10 border-none bg-transparent cursor-pointer p-1 rounded">
                    Excluir Slot
                  </button>
                </div>

                <!-- Product Selector Grid for this Slot -->
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <button
                    *ngFor="let p of availableMenuProducts()"
                    (click)="toggleProductInSlot(slot.id, p.id)"
                    data-testid="combo-product-option"
                    [attr.data-product-id]="p.id"
                    class="p-2.5 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer"
                    [style.borderColor]="slot.products.includes(p.id) ? 'var(--primary)' : 'var(--border)'"
                    [style.background]="slot.products.includes(p.id) ? 'rgba(76,124,89,0.1)' : 'var(--muted)'"
                  >
                    <div class="w-8 h-8 rounded-lg overflow-hidden flex-shrink-0 bg-black/10">
                      <img [src]="p.image" class="w-full h-full object-cover" />
                    </div>
                    <span class="text-[10px] font-bold text-foreground line-clamp-1 flex-1">{{ p.name }}</span>
                    <span *ngIf="slot.products.includes(p.id)" class="text-primary font-bold">✓</span>
                  </button>
                </div>
              </div>
              
              <div *ngIf="comboSlots.length === 0" class="py-12 text-center rounded-2xl border border-dashed border-border text-muted-foreground/50 italic">
                Nenhum slot adicionado. Crie um slot para os clientes escolherem os itens do combo.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .overline-label {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }
  `]
})
export class MenuComponent {
  private productsService = inject(ProductsService);
  private ownerService = inject(OwnerService);

  readonly activeTab = signal<'menu' | 'plateOfDay' | 'combos'>('menu');
  readonly searchQuery = signal<string>('');
  readonly selectedCategory = signal<string>('all');

  // Form toggles
  readonly showForm = signal(false);
  readonly editProduct = signal<Product | undefined>(undefined);
  readonly deleteConfirm = signal(false);

  // Combo modal toggles
  readonly showComboModal = signal(false);
  readonly editCombo = signal<Product | undefined>(undefined);
  readonly deleteConfirmCombo = signal(false);
  readonly comboSaving = signal(false);
  readonly comboError = signal('');
  readonly imageError = signal('');
  readonly openPlateDayId = signal<number | null>(null);

  readonly tabs: { id: 'menu' | 'plateOfDay' | 'combos'; label: string }[] = [
    { id: 'menu', label: 'Lista de Produtos' },
    { id: 'plateOfDay', label: 'Prato do Dia' },
    { id: 'combos', label: 'Combos' }
  ];

  readonly units: InsumoUnit[] = ["g", "kg", "ml", "l", "un", "fatia", "folha", "colher", "porção"];
  readonly weekDays = DAYS_OF_WEEK;
  readonly allergenOptions = ALLERGEN_TYPES;

  // Form State variables
  formState = {
    name: '',
    internalName: '',
    description: '',
    image: '',
    price: 0,
    category: '',
    available: true,
    prepTime: 15,
    allergens: [] as string[],
    featured: false,
    desiredMargin: 40
  };
  formIngredients: (Partial<TechnicalSheetIngredient> & { id: string })[] = [];
  
  readonly formPrice = signal<number>(0);
  readonly formDesiredMargin = signal<number>(40);

  // Combo State variables
  comboState = {
    name: '',
    price: 0,
    image: '',
    description: ''
  };
  comboSlots: { id: string; name: string; products: string[] }[] = [];

  // Expose base services Writable Signals
  readonly products = this.productsService.products;
  readonly categories = this.productsService.categories;
  readonly insumos = this.ownerService.insumos;
  readonly suppliers = this.ownerService.suppliers;
  readonly plateOfDayConfig = this.ownerService.plateOfDay;

  // Filtered lists
  readonly comboProducts = computed(() => 
    this.products().filter(p => p.isCombo)
  );

  readonly availableMenuProducts = computed(() => 
    this.products().filter(p => p.available).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  );

  readonly filteredProducts = computed(() => {
    const search = this.searchQuery().toLowerCase().trim();
    const cat = this.selectedCategory();
    return this.products().filter(p => {
      if (p.isCombo) return false;
      const matchesSearch = p.name.toLowerCase().includes(search) || p.description.toLowerCase().includes(search);
      const matchesCat = cat === 'all' || p.category === cat;
      return matchesSearch && matchesCat;
    });
  });

  // Ingredient cost calculation
  getIngredientCost(ing: any): { unitPrice: number; total: number } {
    if (!ing.insumoId || !ing.quantity) return { unitPrice: 0, total: 0 };
    const cost = this.ownerService.calculateIngredientCost(ing as TechnicalSheetIngredient);
    return { unitPrice: cost.unitPrice, total: cost.total };
  }

  // Margin status helper
  getProductMargin(product: Product) {
    const sheet = this.ownerService.getTechnicalSheetByProduct(product.id);
    if (!sheet) return null;
    const cost = this.ownerService.calculateSheetCost(sheet);
    if (product.price <= 0) return null;
    const pct = ((product.price - cost) / product.price) * 100;
    const color = pct >= 40 ? 'var(--success)' : pct >= 25 ? 'var(--warning)' : 'var(--destructive)';
    return { pct: pct.toFixed(0), color };
  }

  // Calculator panel state
  readonly calculatorState = computed(() => {
    const ingredients = this.formIngredients;
    const price = this.formPrice();
    const desiredMargin = this.formDesiredMargin();

    const totalCost = ingredients.reduce((sum, ing) => {
      if (!ing.insumoId || !ing.quantity) return sum;
      const cost = this.ownerService.calculateIngredientCost(ing as TechnicalSheetIngredient);
      return sum + cost.total;
    }, 0);

    const suggestedPrice = desiredMargin > 0 && desiredMargin < 100 && totalCost > 0
      ? totalCost / (1 - desiredMargin / 100)
      : 0;

    const finalPrice = price > 0 ? price : suggestedPrice;
    const realMargin = finalPrice > 0 && totalCost > 0
      ? ((finalPrice - totalCost) / finalPrice) * 100
      : 0;
    const profit = finalPrice - totalCost;

    const marginColor = realMargin >= 40 ? 'var(--success)' : realMargin >= 25 ? 'var(--warning)' : 'var(--destructive)';
    const marginLabel = realMargin >= 40 ? "Margem Saudável" : realMargin >= 25 ? "Margem Média" : "Margem Baixa";

    return { totalCost, suggestedPrice, realMargin, profit, marginColor, marginLabel };
  });

  onPriceChange(val: number) {
    this.formState.price = val;
    this.formPrice.set(val);
  }

  onMarginChange(val: number) {
    this.formState.desiredMargin = val;
    this.formDesiredMargin.set(val);
  }

  async onImageSelected(event: Event, target: 'product' | 'combo'): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.imageError.set('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      this.imageError.set('Escolha uma imagem JPG, PNG ou WebP.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.imageError.set('A imagem deve ter no máximo 10 MB.');
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas indisponível');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const image = canvas.toDataURL('image/jpeg', 0.82);
      if (target === 'product') this.formState.image = image;
      else this.comboState.image = image;
    } catch {
      this.imageError.set('Não foi possível carregar essa imagem. Tente outro arquivo.');
    }
  }

  toggleAllergen(allergen: string) {
    this.formState.allergens = this.formState.allergens.includes(allergen)
      ? this.formState.allergens.filter(item => item !== allergen)
      : [...this.formState.allergens, allergen];
  }

  // Actions
  openCreateForm() {
    this.editProduct.set(undefined);
    this.deleteConfirm.set(false);
    this.imageError.set('');
    this.formState = {
      name: '',
      internalName: '',
      description: '',
      image: '',
      price: 0,
      category: this.categories()[0]?.id || '',
      available: true,
      prepTime: 15,
      allergens: [],
      featured: false,
      desiredMargin: 45
    };
    this.formPrice.set(0);
    this.formDesiredMargin.set(45);
    this.formIngredients = [];
    this.showForm.set(true);
  }

  openEditForm(product: Product) {
    this.editProduct.set(product);
    this.deleteConfirm.set(false);
    this.imageError.set('');
    this.formState = {
      name: product.name,
      internalName: product.internalName || '',
      description: product.description,
      image: product.image,
      price: product.price,
      category: product.category,
      available: product.available,
      prepTime: product.prepTime || 15,
      allergens: product.allergens ?? [],
      featured: product.featured || false,
      desiredMargin: product.desiredMargin || 45
    };
    this.formPrice.set(product.price);
    this.formDesiredMargin.set(product.desiredMargin || 45);
    const sheet = this.ownerService.getTechnicalSheetByProduct(product.id);
    this.formIngredients = sheet ? sheet.ingredients.map(i => ({ ...i })) : [];
    this.showForm.set(true);
  }

  closeForm() {
    this.showForm.set(false);
    this.editProduct.set(undefined);
  }

  addIngredient() {
    this.formIngredients.push({
      id: `tmp_${Date.now()}`,
      insumoId: '',
      quantity: 0,
      unit: 'g'
    });
  }

  removeIngredient(id: string) {
    this.formIngredients = this.formIngredients.filter(i => i.id !== id);
  }

  async saveProduct() {
    if (!this.formState.name || this.formState.price <= 0) return;

    const prodData: Omit<Product, 'id'> = {
      name: this.formState.name,
      internalName: this.formState.internalName,
      description: this.formState.description,
      image: this.formState.image,
      price: this.formState.price,
      category: this.formState.category,
      available: this.formState.available,
      prepTime: this.formState.prepTime,
      allergens: this.formState.allergens,
      featured: this.formState.featured,
      desiredMargin: this.formState.desiredMargin
    };

    let pId: string;
    const editing = this.editProduct();

    try {
      if (editing) {
        pId = editing.id;
        await this.productsService.updateProduct(pId, prodData);
      } else {
        pId = await this.productsService.addProduct(prodData);
      }

      // Save Technical Sheet
      const validIngredients = this.formIngredients.filter(i => i.insumoId && i.quantity);
      if (validIngredients.length > 0) {
        const sheet: Omit<TechnicalSheet, 'id'> & { id?: string } = {
          productId: pId,
          internalName: this.formState.internalName || this.formState.name,
          desiredMargin: this.formState.desiredMargin,
          ingredients: validIngredients as TechnicalSheetIngredient[],
          id: editing ? this.ownerService.getTechnicalSheetByProduct(editing.id)?.id : undefined
        };
        this.ownerService.saveTechnicalSheet(sheet);
      } else if (editing) {
        this.ownerService.deleteTechnicalSheet(editing.id);
      }
    } catch (err) {
      console.error('Erro ao salvar produto:', err);
    }

    this.closeForm();
  }

  async executeDeleteProduct() {
    const editing = this.editProduct();
    if (editing) {
      try {
        await this.productsService.deleteProduct(editing.id);
        this.ownerService.deleteTechnicalSheet(editing.id);
      } catch (err) {
        console.error('Erro ao deletar produto:', err);
      }
    }
    this.closeForm();
  }

  // Combo Actions
  openCreateCombo() {
    this.editCombo.set(undefined);
    this.deleteConfirmCombo.set(false);
    this.imageError.set('');
    this.comboState = {
      name: '',
      price: 0,
      image: '',
      description: ''
    };
    this.comboSlots = [];
    this.comboError.set('');
    this.showComboModal.set(true);
  }

  openEditCombo(product: Product) {
    this.editCombo.set(product);
    this.deleteConfirmCombo.set(false);
    this.imageError.set('');
    this.comboState = {
      name: product.name,
      price: product.price,
      image: product.image || '',
      description: product.description
    };
    this.comboSlots = product.comboSlots ? product.comboSlots.map(s => ({ ...s })) : [];
    this.comboError.set('');
    this.showComboModal.set(true);
  }

  closeCombo() {
    this.showComboModal.set(false);
    this.editCombo.set(undefined);
  }

  addComboSlot() {
    this.comboSlots.push({
      id: crypto.randomUUID(),
      name: 'Novo Slot',
      products: []
    });
  }

  removeComboSlot(id: string) {
    this.comboSlots = this.comboSlots.filter(s => s.id !== id);
  }

  toggleProductInSlot(slotId: string, productId: string) {
    this.comboSlots = this.comboSlots.map(s => {
      if (s.id !== slotId) return s;
      const isIncluded = s.products.includes(productId);
      return {
        ...s,
        products: isIncluded ? s.products.filter(id => id !== productId) : [...s.products, productId]
      };
    });
  }

  async saveCombo() {
    this.comboError.set('');
    if (!this.comboState.name.trim() || this.comboState.price <= 0 ||
        this.comboSlots.length === 0 || this.comboSlots.some(slot =>
          !slot.name.trim() || slot.products.length === 0
        )) {
      this.comboError.set('Informe nome e preço e configure ao menos um item em cada slot.');
      return;
    }

    const data: Omit<Product, 'id'> = {
      name: this.comboState.name.trim(),
      description: this.comboState.description,
      price: this.comboState.price,
      image: this.comboState.image,
      category: 'combos',
      available: true,
      prepTime: 20,
      isCombo: true,
      comboSlots: this.comboSlots as ComboSlot[]
    };

    const editing = this.editCombo();
    this.comboSaving.set(true);
    try {
      if (editing) {
        await this.productsService.updateProduct(editing.id, data);
      } else {
        await this.productsService.addProduct(data);
      }
      this.closeCombo();
    } catch (error) {
      console.error('Erro ao salvar combo pela API:', error);
      this.comboError.set('Não foi possível salvar o combo. Confira a conexão e tente novamente.');
    } finally {
      this.comboSaving.set(false);
    }
  }

  async executeDeleteCombo() {
    const editing = this.editCombo();
    if (editing) {
      this.comboSaving.set(true);
      try {
        await this.productsService.deleteProduct(editing.id);
        this.closeCombo();
      } catch (error) {
        console.error('Erro ao excluir combo pela API:', error);
        this.comboError.set('Não foi possível excluir o combo. Tente novamente.');
      } finally {
        this.comboSaving.set(false);
      }
    }
  }

  // Plate of the Day
  getProductImage(productId: string): string {
    return this.products().find(p => p.id === productId)?.image || '';
  }

  getProductName(productId: string): string {
    return this.products().find(p => p.id === productId)?.name || '';
  }

  togglePlateOptions(day: number): void {
    this.openPlateDayId.update(openDay => openDay === day ? null : day);
  }

  selectPlateOfDay(day: number, productId: string): void {
    this.savePlateOfDay(day, productId);
    this.openPlateDayId.set(null);
  }

  savePlateOfDay(day: number, productId: string): void {
    this.ownerService.updatePlateOfDay(day, productId);
  }

  formatCurrency(val: number): string {
    return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
}
