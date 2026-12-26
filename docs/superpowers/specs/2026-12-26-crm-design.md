# Our own CRM, grown out of the lead board

**Why.** To win clients, Don needs to see who to chase and what was last said, without typing it in.

**Goals.** A page per person with every conversation in date order; three boards (sales, client work, partners and introductions); a Today page; Claude logs conversations through the connector. The calendar follows in a second piece of work.

**Not goals.** It never sends anything. It holds a short summary of each conversation and a link to the original, not the whole email.

**Approaches.** (1) Claude reads the mailboxes and call notes on a schedule and logs summaries through the connector: nothing to set up, as fresh as the last run. (2) The server reads the mailboxes itself: always fresh, but needs a Google app with mailbox access on this server. (3) An off-the-shelf CRM: not ours. Chosen: 1.

**Decisions**
- A person is still a lead (`lib/leads/store.ts`), with email addresses, phone, LinkedIn and a stage on each board. An empty stage means they are not on that board. Moving someone to "Client" puts them on the client board.
- Conversations are in `/data/crm/conversations.json`. `source` is the original's own id, so logging the same email twice changes the one entry.
- An email is matched to a person by address. Someone unknown becomes a suggestion, which Don adds or ignores. An ignored address is never suggested again.
- The CRM has a password of its own, chosen in the browser by someone with the editor key and kept as a scrypt hash in `/data/crm/access.json`. Once it is set, it is also what approves a new Claude connection.
- If that file cannot be read, the CRM stays shut. Only a file that is not there counts as "not set yet".

**Checked by tests.** Logging twice, unknown addresses, an unreadable access file, setting a password twice, an old cookie after a password change, two saves at once, deleting a person with conversations, restoring from a backup.
