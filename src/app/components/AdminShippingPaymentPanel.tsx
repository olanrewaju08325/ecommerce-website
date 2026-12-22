import { useState, useEffect } from 'react';
import { Truck, Landmark, Plus, Trash2, Edit, Check, X, AlertTriangle, RefreshCcw } from 'lucide-react';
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

const fieldClass =
  'w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary';

const labelClass =
  'text-[11px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-1.5';

export function AdminShippingPaymentPanel() {
  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingZone, setSavingZone] = useState(false);
  const [savingPay, setSavingPay] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{ kind: 'zone' | 'method'; id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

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
    setLoadError(null);
    const errors: string[] = [];

    const [zResult, mResult] = await Promise.allSettled([
      fetchShippingZones(false, { throwOnError: true }),
      fetchPaymentMethods(false, { throwOnError: true }),
    ]);

    if (zResult.status === 'fulfilled') {
      setZones(zResult.value);
    } else {
      setZones([]);
      errors.push(`Shipping locations: ${zResult.reason?.message || 'Failed to load'}`);
    }

    if (mResult.status === 'fulfilled') {
      setMethods(mResult.value);
    } else {
      setMethods([]);
      errors.push(`Payment methods: ${mResult.reason?.message || 'Failed to load'}`);
    }

    if (errors.length > 0) {
      setLoadError(errors.join(' | '));
    }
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
    const trimmedName = zoneForm.name.trim();
    if (!trimmedName) {
      toast.error('Please enter a location name.');
      return;
    }
    setSavingZone(true);
    try {
      const payload = {
        name: trimmedName,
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
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save shipping location. Run the latest SQL migration first.');
    } finally {
      setSavingZone(false);
    }
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = payForm.name.trim();
    if (!trimmedName) {
      toast.error('Please enter a payment method name.');
      return;
    }
    setSavingPay(true);
    try {
      const payload = {
        name: trimmedName,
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
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save payment method. Run the latest SQL migration first.');
    } finally {
      setSavingPay(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      if (pendingDelete.kind === 'zone') {
        await deleteShippingZone(pendingDelete.id);
        toast.success('Location deleted');
      } else {
        await deletePaymentMethod(pendingDelete.id);
        toast.success('Payment method deleted');
      }
      setPendingDelete(null);
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">
          Shipping &amp; Manual Payments
        </h1>
        <p className="text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-widest mt-1">
          Manage delivery rates (Berger &amp; other locations) and manual bank transfer accounts
        </p>
      </div>

      {loadError && (
        <div
          role="alert"
          className="p-4 sm:p-5 rounded-2xl border-2 border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 text-red-900 dark:text-red-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3 text-xs sm:text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-red-700 dark:text-red-300" aria-hidden="true" />
            <div>
              <strong className="font-black block">Could not load database records</strong>
              <span className="break-words">{loadError}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold shrink-0"
          >
            <RefreshCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="text-sm font-semibold text-gray-600 dark:text-gray-300">Loading locations &amp; payment methods...</div>
      ) : (
        <div className="space-y-10">
          {/* SHIPPING ZONES */}
          <section className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 bg-white dark:bg-gray-950 p-5 sm:p-8 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 dark:text-white flex items-center gap-2">
                  <Truck className="w-4 h-4 text-primary" aria-hidden="true" />
                  {zoneForm.id ? 'Edit Location' : 'Add Location'}
                </h2>
                {zoneForm.id && (
                  <button type="button" onClick={resetZoneForm} className="text-xs font-bold text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white flex items-center gap-1">
                    <X className="w-3.5 h-3.5" aria-hidden="true" /> Cancel
                  </button>
                )}
              </div>
              <form onSubmit={handleSaveZone} className="space-y-4">
                <div>
                  <label htmlFor="zone-name" className={labelClass}>
                    Location Name
                  </label>
                  <input
                    id="zone-name"
                    required
                    type="text"
                    value={zoneForm.name}
                    onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })}
                    placeholder="e.g. Berger, Ikeja, Lekki..."
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label htmlFor="zone-fee" className={labelClass}>
                    Shipping Fee
                  </label>
                  <input
                    id="zone-fee"
                    required
                    type="number"
                    min="0"
                    value={zoneForm.fee}
                    onChange={(e) => setZoneForm({ ...zoneForm, fee: e.target.value })}
                    placeholder="1000"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label htmlFor="zone-days" className={labelClass}>
                    Estimated Delivery Time
                  </label>
                  <input
                    id="zone-days"
                    type="text"
                    value={zoneForm.estimated_days}
                    onChange={(e) => setZoneForm({ ...zoneForm, estimated_days: e.target.value })}
                    placeholder="Same day delivery"
                    className={fieldClass}
                  />
                </div>
                <div className="flex items-center justify-between text-xs font-semibold text-gray-800 dark:text-gray-200 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={zoneForm.is_default}
                      onChange={(e) => setZoneForm({ ...zoneForm, is_default: e.target.checked })}
                      className="w-4 h-4 accent-primary"
                    />
                    Default location
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={zoneForm.active}
                      onChange={(e) => setZoneForm({ ...zoneForm, active: e.target.checked })}
                      className="w-4 h-4 accent-primary"
                    />
                    Active
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={savingZone}
                  className="w-full py-3.5 bg-primary text-primary-foreground rounded-xl font-black uppercase text-xs tracking-widest flex items-center justify-center gap-2 hover:bg-primary/90 transition-all disabled:opacity-50"
                >
                  {zoneForm.id ? <Check className="w-4 h-4" aria-hidden="true" /> : <Plus className="w-4 h-4" aria-hidden="true" />}
                  {savingZone ? 'Saving...' : zoneForm.id ? 'Update Location' : 'Save Location'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 bg-white dark:bg-gray-950 p-5 sm:p-8 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm space-y-4">
              <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 dark:text-white">
                Active &amp; Saved Locations ({zones.length})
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
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800"
                    >
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-gray-900 dark:text-white">{z.name}</span>
                          {z.is_default && (
                            <span className="text-[10px] font-black uppercase bg-primary/10 text-primary dark:text-blue-300 px-2 py-0.5 rounded-full">
                              Main
                            </span>
                          )}
                          {!z.active && (
                            <span className="text-[10px] font-black uppercase bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300 px-2 py-0.5 rounded-full">
                              Hidden
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                          <strong className="text-primary dark:text-blue-400">{formatNaira(z.fee)}</strong>
                          {z.estimated_days ? ` • ${z.estimated_days}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`Edit ${z.name}`}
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
                          className="p-2.5 bg-white dark:bg-gray-950 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-700 dark:text-gray-200 hover:text-primary"
                        >
                          <Edit className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${z.name}`}
                          onClick={() => setPendingDelete({ kind: 'zone', id: z.id, name: z.name })}
                          className="p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:text-white transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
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
            <div className="lg:col-span-1 bg-white dark:bg-gray-950 p-5 sm:p-8 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 dark:text-white flex items-center gap-2">
                  <Landmark className="w-4 h-4 text-primary" aria-hidden="true" />
                  {payForm.id ? 'Edit Payment Method' : 'Add Payment Method'}
                </h2>
                {payForm.id && (
                  <button type="button" onClick={resetPayForm} className="text-xs font-bold text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white flex items-center gap-1">
                    <X className="w-3.5 h-3.5" aria-hidden="true" /> Cancel
                  </button>
                )}
              </div>
              <form onSubmit={handleSavePayment} className="space-y-4">
                <div>
                  <label htmlFor="pay-name" className={labelClass}>
                    Method Name
                  </label>
                  <input
                    id="pay-name"
                    required
                    type="text"
                    value={payForm.name}
                    onChange={(e) => setPayForm({ ...payForm, name: e.target.value })}
                    placeholder="Manual Bank Transfer"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label htmlFor="pay-type" className={labelClass}>
                    Type
                  </label>
                  <select
                    id="pay-type"
                    value={payForm.type}
                    onChange={(e) => setPayForm({ ...payForm, type: e.target.value as PaymentMethod['type'] })}
                    className={fieldClass}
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
                      <label htmlFor="pay-bank" className={labelClass}>
                        Bank / Network Name
                      </label>
                      <input
                        id="pay-bank"
                        type="text"
                        value={payForm.bank_name}
                        onChange={(e) => setPayForm({ ...payForm, bank_name: e.target.value })}
                        placeholder="e.g. GTBank / Access / OPay"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="pay-account-name" className={labelClass}>
                        Account Name
                      </label>
                      <input
                        id="pay-account-name"
                        type="text"
                        value={payForm.account_name}
                        onChange={(e) => setPayForm({ ...payForm, account_name: e.target.value })}
                        placeholder="Account holder name"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="pay-account-number" className={labelClass}>
                        Account / Wallet Number
                      </label>
                      <input
                        id="pay-account-number"
                        type="text"
                        value={payForm.account_number}
                        onChange={(e) => setPayForm({ ...payForm, account_number: e.target.value })}
                        placeholder="0123456789"
                        className={fieldClass}
                      />
                    </div>
                  </>
                )}
                <div>
                  <label htmlFor="pay-instructions" className={labelClass}>
                    Buyer Instructions
                  </label>
                  <textarea
                    id="pay-instructions"
                    rows={3}
                    value={payForm.instructions}
                    onChange={(e) => setPayForm({ ...payForm, instructions: e.target.value })}
                    placeholder="Transfer the exact total and send your receipt on WhatsApp..."
                    className={`${fieldClass} resize-none`}
                  />
                </div>
                <div className="flex items-center justify-between text-xs font-semibold text-gray-800 dark:text-gray-200 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={payForm.is_default}
                      onChange={(e) => setPayForm({ ...payForm, is_default: e.target.checked })}
                      className="w-4 h-4 accent-primary"
                    />
                    Default method
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={payForm.active}
                      onChange={(e) => setPayForm({ ...payForm, active: e.target.checked })}
                      className="w-4 h-4 accent-primary"
                    />
                    Active
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={savingPay}
                  className="w-full py-3.5 bg-primary text-primary-foreground rounded-xl font-black uppercase text-xs tracking-widest flex items-center justify-center gap-2 hover:bg-primary/90 transition-all disabled:opacity-50"
                >
                  {payForm.id ? <Check className="w-4 h-4" aria-hidden="true" /> : <Plus className="w-4 h-4" aria-hidden="true" />}
                  {savingPay ? 'Saving...' : payForm.id ? 'Update Method' : 'Save Method'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 bg-white dark:bg-gray-950 p-5 sm:p-8 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm space-y-4">
              <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 dark:text-white">
                Configured Payment Methods ({methods.length})
              </h2>
              {methods.length === 0 ? (
                <p className="text-sm text-gray-600 dark:text-gray-300 py-8 text-center">
                  No payment methods found. Run the latest SQL migration to add Manual Bank Transfer.
                </p>
              ) : (
                <div className="space-y-3">
                  {methods.map((m) => (
                    <div
                      key={m.id}
                      className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-gray-900 dark:text-white">{m.name}</span>
                          {m.is_default && (
                            <span className="text-[10px] font-black uppercase bg-primary/10 text-primary dark:text-blue-300 px-2 py-0.5 rounded-full">
                              Default
                            </span>
                          )}
                          {!m.active && (
                            <span className="text-[10px] font-black uppercase bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300 px-2 py-0.5 rounded-full">
                              Disabled
                            </span>
                          )}
                        </div>
                        {m.bank_name && (
                          <p className="text-xs text-gray-700 dark:text-gray-200">
                            {m.bank_name} • {m.account_name} • <strong>{m.account_number}</strong>
                          </p>
                        )}
                        {m.instructions && (
                          <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">{m.instructions}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          aria-label={`Edit ${m.name}`}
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
                          className="p-2.5 bg-white dark:bg-gray-950 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-700 dark:text-gray-200 hover:text-primary"
                        >
                          <Edit className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${m.name}`}
                          onClick={() => setPendingDelete({ kind: 'method', id: m.id, name: m.name })}
                          className="p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:text-white transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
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

      {pendingDelete && (
        <div
          className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm deletion"
          onClick={() => !deleting && setPendingDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-gray-900 rounded-3xl p-6 border border-gray-200 dark:border-gray-700 shadow-2xl space-y-4"
          >
            <h3 className="text-lg font-black text-gray-900 dark:text-white">
              Delete {pendingDelete.kind === 'zone' ? 'shipping location' : 'payment method'}?
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Remove <strong>{pendingDelete.name}</strong>? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-xs font-bold text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
