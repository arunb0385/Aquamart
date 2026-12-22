// The error of a field goes away as soon as the field is edited.
export const withoutField = (error, key) => (error ? { message: error.message, status: error.status, fields: Object.fromEntries(Object.entries(error.fields).filter(([name]) => name !== key)) } : error);
