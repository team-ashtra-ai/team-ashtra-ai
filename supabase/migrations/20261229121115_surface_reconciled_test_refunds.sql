begin;
set local lock_timeout='3s';
-- Annotate only the rows already selected by the desk's role checks.
-- Keep paymentReview intact so old clients and all redemption guards stay closed.
do $patch$
declare
 src text:=pg_get_functiondef('ashtra_rpc_private.school_desk(text,jsonb)'::regprocedure);
begin
 if strpos(src,'''paymentReview'',ashtra_school.payment_review(o.session_id)')=0
    or strpos(src,'''paymentReview'',ashtra_school.payment_review(r.stripe_session_id)')=0 then
   raise exception 'Unexpected school desk definition';
 end if;
 src:=replace(src,'''paymentReview'',ashtra_school.payment_review(o.session_id)',
   $field$'testRefundClosed',case when o.test_only then ashtra_school.finished_test_refund(o.id) else false end,
     'paymentReview',ashtra_school.payment_review(o.session_id)$field$);
 src:=replace(src,'''paymentReview'',ashtra_school.payment_review(r.stripe_session_id)',
   $field$'testRefundClosed',r.test_only and r.stripe_session_id is null and exists(
      select from ashtra_school.credit_events cr where cr.lesson=r.lesson_id and cr.kind='reserve'
        and ashtra_school.finished_test_refund(cr.purchase)),
     'paymentReview',ashtra_school.payment_review(r.stripe_session_id)$field$);
 execute src;
end $patch$;
commit;
