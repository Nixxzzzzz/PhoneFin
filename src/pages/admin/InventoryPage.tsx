import React, { useMemo, useState } from 'react';
import { Edit2, Eye, PackagePlus, Plus, Search } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { usePhoneFin } from '../../services/phoneFinStore';
import type { SmartphoneBrand, SmartphoneProduct } from '../../types';
import { formatINR, validateImei } from '../../utils/formatters';

const BRANDS: SmartphoneBrand[] = ['Apple', 'Samsung', 'OnePlus', 'Vivo', 'Oppo', 'Xiaomi'];

export const InventoryPage: React.FC = () => {
  const { state, addProduct, updateProduct, updateStock } = usePhoneFin();
  const [search, setSearch] = useState('');
  const [viewFilter, setViewFilter] = useState<'All' | 'Available' | 'Sold'>('All');
  const [brandFilter, setBrandFilter] = useState<string>('All');

  const [detailProduct, setDetailProduct] = useState<SmartphoneProduct | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SmartphoneProduct | null>(null);

  const [brand, setBrand] = useState<SmartphoneBrand>('Apple');
  const [modelName, setModelName] = useState('');
  const [storage, setStorage] = useState('256 GB');
  const [colour, setColour] = useState('');
  const [imei, setImei] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('50000');
  const [sellingPrice, setSellingPrice] = useState('56999');
  const [stockQty, setStockQty] = useState('3');
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      const matchSearch =
        !q ||
        p.modelName.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.imei.includes(q) ||
        p.id.toLowerCase().includes(q);
      const matchBrand = brandFilter === 'All' || p.brand === brandFilter;
      const matchView =
        viewFilter === 'All' ||
        (viewFilter === 'Available' && p.availabilityStatus !== 'Sold' && p.stockQty > 0) ||
        (viewFilter === 'Sold' && p.availabilityStatus === 'Sold');
      return matchSearch && matchBrand && matchView;
    });
  }, [state.products, search, brandFilter, viewFilter]);

  const openAdd = () => {
    setEditing(null);
    setBrand('Samsung');
    setModelName('');
    setStorage('256 GB');
    setColour('');
    setImei('');
    setSerialNumber('');
    setPurchasePrice('45000');
    setSellingPrice('51999');
    setStockQty('2');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (p: SmartphoneProduct) => {
    setEditing(p);
    setBrand(p.brand);
    setModelName(p.modelName);
    setStorage(p.storage);
    setColour(p.colour);
    setImei(p.imei);
    setSerialNumber(p.serialNumber);
    setPurchasePrice(String(p.purchasePrice));
    setSellingPrice(String(p.sellingPrice));
    setStockQty(String(p.stockQty));
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const imeiCheck = validateImei(imei);
    if (!imeiCheck.valid) {
      setFormError(imeiCheck.error ?? 'Invalid IMEI');
      return;
    }
    if (!modelName.trim() || !serialNumber.trim()) {
      setFormError('Model Name and Serial Number are required.');
      return;
    }

    if (editing) {
      const res = updateProduct(editing.id, {
        brand,
        modelName: modelName.trim(),
        storage: storage.trim(),
        colour: colour.trim(),
        imei: imei.trim(),
        serialNumber: serialNumber.trim(),
        purchasePrice: Number(purchasePrice),
        sellingPrice: Number(sellingPrice),
        stockQty: Number(stockQty),
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Failed to update product.');
        return;
      }
    } else {
      const res = addProduct({
        brand,
        modelName: modelName.trim(),
        storage: storage.trim(),
        colour: colour.trim(),
        imei: imei.trim(),
        serialNumber: serialNumber.trim(),
        purchasePrice: Number(purchasePrice),
        sellingPrice: Number(sellingPrice),
        stockQty: Number(stockQty),
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Failed to add product.');
        return;
      }
    }
    setFormOpen(false);
  };

  const availableUnits = state.products.reduce((acc, p) => acc + p.stockQty, 0);
  const soldCount = state.products.filter((p) => p.availabilityStatus === 'Sold').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Smartphone Inventory</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {availableUnits} units available in stock • {soldCount} sold devices tracked by IMEI
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-900 text-white text-sm font-medium hover:bg-blue-800 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Smartphone
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Model, Brand, Product ID, or 15-digit IMEI..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={viewFilter}
            onChange={(e) => setViewFilter(e.target.value as 'All' | 'Available' | 'Sold')}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="All">All Devices</option>
            <option value="Available">Available Inventory</option>
            <option value="Sold">Sold Devices</option>
          </select>
          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="All">All Brands</option>
            {BRANDS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">IMEI / Serial</th>
                <th className="px-4 py-3 text-right">Purchase</th>
                <th className="px-4 py-3 text-right">Selling</th>
                <th className="px-4 py-3 text-center">Stock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {p.brand} {p.modelName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {p.id} • {p.storage} • {p.colour}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs text-slate-800">{p.imei}</div>
                    <div className="font-mono text-[11px] text-slate-500">{p.serialNumber}</div>
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {formatINR(p.purchasePrice)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">
                    {formatINR(p.sellingPrice)}
                  </td>
                  <td className="px-4 py-3 text-center font-medium text-slate-900">
                    {p.stockQty}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={p.availabilityStatus} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDetailProduct(p)}
                        className="p-1.5 rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                        title="View IMEI Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                        title="Edit Smartphone"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      {p.availabilityStatus !== 'Sold' && (
                        <button
                          type="button"
                          onClick={() => updateStock(p.id, p.stockQty + 1)}
                          className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                          title="Add +1 Stock"
                        >
                          <PackagePlus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Smartphone (${editing.id})` : 'Add New Smartphone'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-xs border border-rose-200">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Brand</label>
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value as SmartphoneBrand)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {BRANDS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Model Name *</label>
              <input
                type="text"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="e.g. Galaxy S24 Ultra"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Storage</label>
              <input
                type="text"
                value={storage}
                onChange={(e) => setStorage(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Colour</label>
              <input
                type="text"
                value={colour}
                onChange={(e) => setColour(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                15-Digit IMEI Number *
              </label>
              <input
                type="text"
                maxLength={15}
                value={imei}
                onChange={(e) => setImei(e.target.value.replace(/\D/g, ''))}
                placeholder="354829104829999"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Serial Number *
              </label>
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Purchase Price (₹)
              </label>
              <input
                type="number"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                min={0}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Selling Price (₹)
              </label>
              <input
                type="number"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                min={0}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Stock Quantity</label>
              <input
                type="number"
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                min={0}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-900 text-white text-sm font-medium hover:bg-blue-800"
            >
              {editing ? 'Update Smartphone' : 'Add to Inventory'}
            </button>
          </div>
        </form>
      </Modal>

      {/* IMEI Detail Modal */}
      <Modal
        open={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        title="IMEI &amp; Device Tracking Details"
        subtitle={detailProduct ? `${detailProduct.brand} ${detailProduct.modelName}` : ''}
        maxWidthClass="max-w-lg"
      >
        {detailProduct && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Product ID</p>
                <p className="font-mono font-semibold">{detailProduct.id}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <StatusBadge status={detailProduct.availabilityStatus} />
              </div>
              <div>
                <p className="text-xs text-slate-500">IMEI Number</p>
                <p className="font-mono font-semibold">{detailProduct.imei}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Serial Number</p>
                <p className="font-mono font-semibold">{detailProduct.serialNumber}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Storage / Colour</p>
                <p className="font-medium">
                  {detailProduct.storage} • {detailProduct.colour}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Selling Price</p>
                <p className="font-bold text-slate-900">{formatINR(detailProduct.sellingPrice)}</p>
              </div>
            </div>
            {detailProduct.soldToCustomerId && (
              <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 text-xs">
                <p className="font-semibold text-blue-900">Sold Device Ownership</p>
                <p className="text-slate-700 mt-1">
                  Customer:{' '}
                  <span className="font-semibold">
                    {state.customers.find((c) => c.id === detailProduct.soldToCustomerId)?.fullName ??
                      detailProduct.soldToCustomerId}
                  </span>
                </p>
                <p className="text-slate-700">Sale ID: {detailProduct.soldSaleId}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
