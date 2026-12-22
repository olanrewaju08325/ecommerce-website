import { useState, useEffect } from 'react';
import { Truck, Landmark, Plus, Trash2, Edit, Check, X } from 'lucide-react';
import {
  fetchShippingZones,
  createShippingZone,
  updateShippingZone,
  deleteShippingZone,
  fetchPaymentMethods,
  createPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod,
  type ShippingZone,
  type PaymentMethod,
} from '../../lib/api';
import { formatNaira } from '../../lib/utils';
import { toast } from 'sonner';

export function AdminShippingPaymentPanel() {
  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);

  const [zoneForm, setZoneForm] = useState({
    id: '' as string,
    name: '',
    fee: '',
    estimated_days: '',
    is_default: false,
    active: true,
  });

  const [payForm, setPayForm] = useState({
    id: '' as string,
    name: '',
    type: 'bank_transfer' as PaymentMethod['type'],
    bank_name: '',
    account_name: '',
    account_number: '',
    instructions: '',
    is_default: false,
    active: true,
  });

  const loadAll = async () => {
    setLoading(true);
    const [z, m] = await Promise.all([fetchShippingZones(false), fetchPaymentMethods(false)]);
    setZones(z);
    setMethods(m);
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const resetZoneForm = () =>
    setZoneForm({ id: '', name: '', fee: '', estimated_days: '', is_default: false, active: true });

  const resetPayForm = () =>
    setPayForm({
      id: '',
      name: '',
      type: 'bank_transfer',
      bank_name: '',
      account_name: '',
      account_number: '',
      instructions: '',
      is_default: false,
      active: true,
    });

  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: zoneForm.name.trim(),
        fee: Math.max(0, Number(zoneForm.fee || 0)),
        estimated_days: zoneForm.estimated_days.trim() || null,
        is_default: zoneForm.is_default,
        active: zoneForm.active,
        sort_order: zoneForm.is_default ? 1 : zones.length + 1,
      };
      if (zoneForm.id) {
        await updateShippingZone(zoneForm.id, payload);
        toast.success('Shipping location updated!');
      } else {
        await createShippingZone(payload);
        toast.success('Shipping location added!');
      }
      resetZoneForm();
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save shipping location. Run the latest SQL migration first.');
    }
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: payForm.name.trim(),
        type: payForm.type,
        bank_name: payForm.bank_name.trim() || null,
        account_name: payForm.account_name.trim() || null,
        account_number: payForm.account_number.trim() || null,
        instructions: payForm.instructions.trim() || null,
        is_default: payForm.is_default,
        active: payForm.active,
        sort_order: payForm.is_default ? 1 : methods.length + 1,
      };
      if (payForm.id) {
        await updatePaymentMethod(payForm.id, payload);
        toast.success('Payment method updated!');
      } else {
        await createPaymentMethod(payload);
        toast.success('Payment method added!');
      }
      resetPayForm();
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save payment method. Run the latest SQL migration first.');
    }
  };

  return (
    <div className="space-y-12 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">
          Shipping & Manual Payments
        </h1>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">
          Manage delivery rates (Berger & other locations) and manual bank transfer accounts
        </p>
      </div>

      {loading ? (
        <div className="text-sm font-semibold text-gray-400">Loading locations & payment methods...</div>
      ) : (
        <div className="space-y-12">
          {/* SHIPPING ZONES */}
          <section className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 bg-white dark:bg-gray-950 p-6 sm:p-8 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 dark:text-white flex items-center gap-2">
                  <Truck className="w-4 h-4 text-primary" />
                  {zoneForm.id ? 'Edit Location' : 'Add Location'}
                </h2>
                {zoneForm.id && (
                  <button type="button" onClick={resetZoneForm} className="text-xs text-gray-400 hover:text-gray-900 flex items-center gap-1">
                    <X className="w-3.5 h-3.5" /> Cancel
                  </button>
                )}
              </div>
              <form onSubmit={handleSaveZone} className="space-y-4">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1.5">
                    Location Name
                  </label>
                  <input
                    required
                    type="text"
                    value={zoneForm.name}
                    onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })}
                    placeholder="e.g. Berger, Kumasi, Accra..."
                    className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl text-sm font-semibold outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1.5">
                    Shipping Fee
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={zoneForm.fee}
                    onChange={(e) => setZoneForm({ ...zoneForm, fee: e.target.value })}
                    placeholder="1000"
                    className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl text-sm font-semibold outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1.5">
                    Estimated Delivery Time
                  </label>
                  <input
                    type="text"
                    value={zoneForm.estimated_days}
                    onChange={(e) => setZoneForm({ ...zoneForm, estimated_days: e.target.value })}
                    placeholder="Same day delivery"
                    className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl text-sm font-semibold outline-none"
                  />
                </div>
                <div className="flex items-center justify-between text-xs font-semibold pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={zoneForm.is_default}
                      onChange={(e) => setZoneForm({ ...zoneForm, is_default: e.target.checked })}
                    />
                    Default location
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={zoneForm.active}
                      onChange={(e) => setZoneForm({ ...zoneForm, active: e.target.checked })}
                    />
                    Active
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full py-3.5 bg-primary text-primary-foreground rounded-xl font-black uppercase text-xs tracking-widest flex items-center justify-center gap-2 hover:bg-primary/90 transition-all"
                >
                  {zoneForm.id ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {zoneForm.id ? 'Update Location' : 'Save Location'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 bg-white dark:bg-gray-950 p-6 sm:p-8 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-sm space-y-4">
              <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 dark:text-white">
                Active & Saved Locations ({zones.length})
              </h2>
              {zones.length === 0 ? (
                <p className="text-sm text-gray-600 dark:text-gray-300 py-8 text-center">
                  No shipping zones found. Run the latest SQL migration to create Berger and default zones.
                </p>
              ) : (
                <div className="space-y-3">
                  {zones.map((z) => (
                    <div
                      key={z.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800"
                    >
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-gray-900 dark:text-white">{z.name}</span>
                          {z.is_default && (
                            <span className="text-[9px] font-black uppercase bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                              Main
                            </span>
                          )}
                          {!z.active && (
                            <span className="text-[9px] font-black uppercase bg-gray-200 text-gray-500 px-2 py-0.5 rounded-full">
                              Hidden
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          <strong className="text-primary">{formatNaira(z.fee)}</strong>
                          {z.estimated_days ? ` • ${z.estimated_days}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setZoneForm({
                              id: z.id,
                              name: z.name,
                              fee: String(z.fee),
                              estimated_days: z.estimated_days || '',
                              is_default: Boolean(z.is_default),
                              active: z.active,
                            })
                          }
                          className="p-2.5 bg-white dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl text-gray-600 hover:text-primary"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm(`Delete "${z.name}"?`)) return;
                            try {
                              await deleteShippingZone(z.id);
                              toast.success('Location deleted');
                              loadAll();
                            } catch (err: any) {
                              toast.error(err?.message || 'Delete failed');
                            }
                          }}
                          className="p-2.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900 rounded-xl text-rose-500 hover:bg-rose-500 hover:text-white transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* PAYMENT METHODS */}
          <section className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 bg-white dark:bg-gray-950 p-6 sm:p-8 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 dark:text-white flex items-center gap-2">
                  <Landmark className="w-4 h-4 text-primary" />
                  {payForm.id ? 'Edit Payment Method' : 'Add Payment Method'}
                </h2>
                {payForm.id && (
                  <button type="button" onClick={resetPayForm} className="text-xs text-gray-400 hover:text-gray-900 flex items-center gap-1">
                    <X className="w-3.5 h-3.5" /> Cancel
                  </button>
                )}
              </div>
              <form onSubmit={handleSavePayment} className="space-y-4">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1.5">
                    Method Name
                  </label>
                  <input
                    required
                    type="text"
                    value={payForm.name}
                    onChange={(e) => setPayForm({ ...payForm, name: e.target.value })}
                    placeholder="Manual Bank Transfer"
                    className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl text-sm font-semibold outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1.5">
                    Type
                  </label>
                  <select
                    value={payForm.type}
                    onChange={(e) => setPayForm({ ...payForm, type: e.target.value as PaymentMethod['type'] })}
                    className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl text-sm font-semibold outline-none"
                  >
                    <option value="bank_transfer">Manual Bank Transfer</option>
                    <option value="cash_on_delivery">Cash on Delivery</option>
                    <option value="mobile_money">Mobile Money</option>
                    <option value="other">Other Manual Option</option>
                  </select>
                </div>
                {payForm.type !== 'cash_on_delivery' && (
                  <>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1.5">
                        Bank / Network Name
                      </label>
                      <input
                        type="text"
                        value={payForm.bank_name}
                        onChange={(e) => setPayForm({ ...payForm, bank_name: e.target.value })}
                        placeholder="e.g. GCB Bank / GTBank / MTN MoMo"
                        className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl text-sm font-semibold outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1.5">
                        Account Name
                      </label>
                      <input
                        type="text"
                        value={payForm.account_name}
                        onChange={(e) => setPayForm({ ...payForm, account_name: e.target.value })}
                        placeholder="Account holder name"
                        className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl text-sm font-semibold outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1.5">
                        Account / Wallet Number
                      </label>
                      <input
                        type="text"
                        value={payForm.account_number}
                        onChange={(e) => setPayForm({ ...payForm, account_number: e.target.value })}
                        placeholder="0123456789"
                        className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl text-sm font-semibold outline-none"
                      />
                    </div>
                  </>
                )}
                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1.5">
                    Buyer Instructions
                  </label>
                  <textarea
                    rows={3}
                    value={payForm.instructions}
                    onChange={(e) => setPayForm({ ...payForm, instructions: e.target.value })}
                    placeholder="Transfer the exact total and send your receipt on WhatsApp..."
                    className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl text-sm font-semibold outline-none resize-none"
                  />
                </div>
                <div className="flex items-center justify-between text-xs font-semibold pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={payForm.is_default}
                      onChange={(e) => setPayForm({ ...payForm, is_default: e.target.checked })}
                    />
                    Default method
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={payForm.active}
                      onChange={(e) => setPayForm({ ...payForm, active: e.target.checked })}
                    />
                    Active
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full py-3.5 bg-primary text-primary-foreground rounded-xl font-black uppercase text-xs tracking-widest flex items-center justify-center gap-2 hover:bg-primary/90 transition-all"
                >
                  {payForm.id ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {payForm.id ? 'Update Method' : 'Save Method'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 bg-white dark:bg-gray-950 p-6 sm:p-8 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-sm space-y-4">
              <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 dark:text-white">
                Configured Payment Methods ({methods.length})
              </h2>
              {methods.length === 0 ? (
                <p className="text-sm text-gray-400 py-8 text-center">
                  No payment methods found. Run the latest SQL migration to add Manual Bank Transfer.
                </p>
              ) : (
                <div className="space-y-3">
                  {methods.map((m) => (
                    <div
                      key={m.id}
                      className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-gray-900 dark:text-white">{m.name}</span>
                          {m.is_default && (
                            <span className="text-[9px] font-black uppercase bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                              Default
                            </span>
                          )}
                          {!m.active && (
                            <span className="text-[9px] font-black uppercase bg-gray-200 text-gray-500 px-2 py-0.5 rounded-full">
                              Disabled
                            </span>
                          )}
                        </div>
                        {m.bank_name && (
                          <p className="text-xs text-gray-600 dark:text-gray-300">
                            {m.bank_name} • {m.account_name} • <strong>{m.account_number}</strong>
                          </p>
                        )}
                        {m.instructions && (
                          <p className="text-xs text-gray-500 leading-relaxed">{m.instructions}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setPayForm({
                              id: m.id,
                              name: m.name,
                              type: m.type,
                              bank_name: m.bank_name || '',
                              account_name: m.account_name || '',
                              account_number: m.account_number || '',
                              instructions: m.instructions || '',
                              is_default: Boolean(m.is_default),
                              active: m.active,
                            })
                          }
                          className="p-2.5 bg-white dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl text-gray-600 hover:text-primary"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm(`Delete "${m.name}"?`)) return;
                            try {
                              await deletePaymentMethod(m.id);
                              toast.success('Payment method deleted');
                              loadAll();
                            } catch (err: any) {
                              toast.error(err?.message || 'Delete failed');
                            }
                          }}
                          className="p-2.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900 rounded-xl text-rose-500 hover:bg-rose-500 hover:text-white transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
