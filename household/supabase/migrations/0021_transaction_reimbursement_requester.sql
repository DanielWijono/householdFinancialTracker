alter table public.transactions
  add column reimbursement_requester text,
  add constraint tx_reimbursement_requester_chk check (
    reimbursement_requester is null
    or (paid_by = 'joint' and reimbursement_requester in ('daniel', 'adel'))
  );
