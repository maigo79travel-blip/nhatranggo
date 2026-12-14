export const normalizePhoneInput = (value: string) =>
  value.replace(/[\s().-]/g, "");
