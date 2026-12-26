// How many vacation days a user can mark per calendar year (Profile -> Vacation mode).
// Change the number to adjust the allowance, or set it to null to let users take as many as they want.
export const VACATION_DAYS_PER_YEAR: number | null = 15;

// Longest single vacation and how far ahead it can start; keeps dates sensible when there is no yearly limit
export const MAX_VACATION_SPAN_DAYS = 366;
