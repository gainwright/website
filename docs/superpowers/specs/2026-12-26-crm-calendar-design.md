# The CRM's calendar

**Why.** To see the week and who each call is with in one place, and to add and move calls without leaving the CRM.

**Decisions**
- The server talks to Google itself, through a client internal to our Workspace. An app open to anyone would need Google's review, or lose its sign-in every week. The other calendars are shared with the Workspace account.
- Everything chosen is shown in one week. The same event in two calendars shows once.
- A synced copy does not say which calendar it came from, and some are not our business. So every copy is "Busy", decided on the server, unless it is with someone in the CRM or Don says who it is with.
- An event is linked by Don's choice, then a guest's address, then a full name in the title. A first name is not enough.
- The CRM never sends anything: nobody is invited, and an event with guests, or booked through Calendly, is changed there so that they are told.
- Booked calls appear on people's pages from the calendar. Claude's daily run no longer adds them once the calendar is connected.

**Not goals.** Editing guests, all-day entries or a whole repeating series; those open in Google.
