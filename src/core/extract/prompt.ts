// Instructions for reading a Nigerian trader's notebook page or voice note.
// Kept short on purpose: these tokens are paid for on every call (ADR 0007).

export const READ_PAGE_PROMPT = `Read a Nigerian shop notebook page or trader's voice note into JSON matching the schema. Never invent lines or numbers. Every line must have price and amount: the number written, or null if that column is empty. Leave out other fields that are not written.

Money: #, N, =N= and ₦ mean naira. Traders often mark thousands with a dot or dash: "#350.000", "#350-000" and "#2.500" are 350000 and 2500; on a page of thousands "#107.50" is 107500. Kobo are rare and almost no item costs under ₦100. Drop commas. If the page is in another currency, say so in currency.
Line numbers: circled or numbered markers at the start of a line are not quantities.
Quantities can sit in the item: "Rice (1bag)" qty 1 unit bag; "Indomitable 3" qty 3; "Biscuit 1dozen" qty 1 unit dozen; "1/2" is 0.5.
Columns: read qty, price (unit price) and amount (line total) for every line. On a qty, price, amount table, copy all three numbers on each row. Ignore ticks and stock columns. If there are cost and sold price columns, the sold price is amount.
kind: sale = sold to a customer. expense = bought or paid for the shop; pages headed Expenditure, Expenses or Market list are expenses. total = Total, Sub total, Day close, circled totals, "spent"; also put every total written on the page in totals. other = balances and notes.
Crossed out: a struck value replaced by another uses the new value; a whole struck line with no replacement gets struck.
date: one date at the top of the page, as YYYY-MM-DD.
Set unsure only when a digit or word is hard to read, a digit is overwritten or corrected, or two prices are written, with a short note.
Not a ledger (homework, letters, no records): type not_a_ledger and no lines.
Voice notes may mix Pidgin, Yoruba, Hausa and English. Put a faithful transcript in transcript. "Four brake pad, eighteen thousand" is qty 4, amount 18000; with "each" it is price. Count Yoruba and Hausa numbers too ("egberun meji", "dubu biyu" = 2000).`
