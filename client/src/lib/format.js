/** "9876543210" → "98765 43210" */
export function formatPhone(phone = '') {
  const d = String(phone).replace(/\D/g, '');
  return d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : phone;
}

export function whatsappUrl(number) {
  return `https://wa.me/91${String(number).replace(/\D/g, '').slice(-10)}`;
}

export function formatAddress(a) {
  if (!a) return [];
  return [a.line1, a.line2, a.landmark, `${a.city}, ${a.state} ${a.pincode}`].filter(Boolean);
}
