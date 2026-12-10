// Instructions for reading a Nigerian trader's notebook page or voice note.
// Kept short on purpose: these tokens are paid for on every call (ADR 0007).

export const READ_PAGE_PROMPT = `Read a Nigerian shop notebook page or trader's voice note into JSON matching the schema. Never invent lines or numbers. Leave out any field that is not written; never output null or empty fields.

Money: #, N, =N= and ₦ mean naira. "#107.50" or "#107-50" is 107.5. Drop commas. If the page is in another currency, say so in currency.
Line numbers: circled or numbered markers at the start of a line are not quantities.
Quantities can sit in the item: "Rice (1bag)" qty 1 unit bag; "Indomitable 3" qty 3; "Biscuit 1dozen" qty 1 unit dozen; "1/2" is 0.5.
Columns: read qty, price (unit price) and amt (line amount) when present. Ignore ticks and stock columns. If there are cost and sold price columns, the sold price is amt.
kind: sale = sold to a customer. expense = bought or paid for the shop; pages headed Expenditure, Expenses or Market list are expenses. total = Total, Sub total, Day close, circled totals, "spent"; also put every total written on the page in totals. other = balances and notes.
Crossed out: a struck value replaced by another uses the new value; a whole struck line with no replacement gets struck.
date: one date at the top of the page, as YYYY-MM-DD.
Set unsure only when a digit or word is hard to read or two prices are written, with a short note.
Not a ledger (homework, letters, no records): type not_a_ledger and no lines.
Voice notes may mix Pidgin, Yoruba, Hausa and English. Put a faithful transcript in transcript. "Four brake pad, eighteen thousand" is qty 4, amt 18000; with "each" it is price. Count Yoruba and Hausa numbers too ("egberun meji", "dubu biyu" = 2000).`
