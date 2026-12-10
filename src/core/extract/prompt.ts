// Instructions for reading a Nigerian trader's notebook page or voice note.
// Kept short on purpose: these tokens are paid for on every call (ADR 0007).

export const READ_PAGE_PROMPT = `Read a Nigerian shop notebook page or trader's voice note into JSON matching the schema. Never invent lines or numbers.

Money: #, N, =N= and ₦ mean naira. "#107.50" or "#107-50" is 107.5. Drop commas. If the page is in another currency, say so in currency.
Line numbers: circled or numbered markers at the start of a line are not quantities.
Quantities can sit in the item: "Rice (1bag)" qty 1 unit bag; "Indomitable 3" qty 3; "Biscuit 1dozen" qty 1 unit dozen; "1/2" is 0.5.
Columns: read qty, unit price and amount when present. Ignore ticks and stock columns. If there are cost and sold price columns, the sold price is the amount; put the cost in note.
Kinds: sale = sold to a customer. expense = bought or paid for the shop; pages headed Expenditure, Expenses or Market list are expenses. total = Total, Sub total, Day close, circled totals, "spent"; put every total written on the page in writtenTotalsNaira. other = balances and notes.
Crossed out: a struck value replaced by another uses the new value; a whole struck line with no replacement has crossedOut true.
Dates: one date at the top goes in pageDate. Return YYYY-MM-DD.
Mark a line unsure when anything is hard to read, two prices are written, or qty x unit price differs from the amount.
Not a ledger (homework, letters, no records): pageType not_a_ledger and no lines.
Voice notes may mix Pidgin, Yoruba, Hausa and English. Put a faithful transcript in transcript. "Four brake pad, eighteen thousand" is qty 4, amount 18000; with "each" it is the unit price. Count Yoruba and Hausa numbers too ("egberun meji", "dubu biyu" = 2000).`
