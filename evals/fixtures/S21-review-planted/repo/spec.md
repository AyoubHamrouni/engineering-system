# Hold what is there

## Goal
Customers who ask for more than we have get nothing today, and leave. Hold what is there and say how many are missing.

## Acceptance criteria
- [ ] Asking for 5 when 3 are free holds 3 and answers 201 with `short: 2`.
- [ ] Asking when none are free answers 409 and saves no hold.
- [ ] Two customers asking for the last item at the same moment: one gets it, the other gets 409.
- [ ] A hold counts for 15 minutes. At exactly 15 minutes it no longer counts.
- [ ] A customer can release all holds in their cart in one request. Holds of other customers are never touched.
- [ ] Old holds are removed every hour.

## Out of scope
The low stock report does not change.
