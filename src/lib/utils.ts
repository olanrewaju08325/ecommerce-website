export function formatNaira(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function validateNigerianPhone(phone: string): boolean {
  // Supports formats: 08012345678, +2348012345678, 2348012345678, 070, 090, 081, etc.
  const regex = /^(?:\+234|234|0)?(?:70|80|81|90|91|70|80|81|90|91)\d{8}$/;
  return regex.test(phone.replace(/\s/g, ''));
}
