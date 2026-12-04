import { useEffect } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Clock3, CreditCard, ShieldCheck } from "lucide-react";
import { Container } from "../../../components/ui/Container";
import { getGuestWorkshopBooking, verifyGuestWorkshopPayment } from "../api";

const money = (amount: number | string | null, currency = "NGN") => {
  if (amount == null) return "To be confirmed";
  return new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(amount));
};

const dateTime = (value: string) => new Date(value).toLocaleString("en-NG", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Africa/Lagos",
});

export const WorkshopPaymentConfirmationPage = () => {
  const { reference = "", token = "" } = useParams();
  const [searchParams] = useSearchParams();
  const paymentReference = searchParams.get("payment_reference") || searchParams.get("reference") || searchParams.get("trxref");
  const queryClient = useQueryClient();

  const bookingQuery = useQuery({
    queryKey: ["workshops", "guest-booking", reference, token],
    queryFn: () => getGuestWorkshopBooking(reference, token),
    enabled: Boolean(reference && token),
    retry: false,
  });

  const paymentQuery = useQuery({
    queryKey: ["payments", "verify", paymentReference],
    queryFn: () => verifyGuestWorkshopPayment({ bookingReference: reference, token, paymentReference: paymentReference as string }),
    enabled: Boolean(paymentReference),
    retry: false,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (paymentQuery.data?.status === "SUCCESS") {
      queryClient.invalidateQueries({ queryKey: ["workshops", "guest-booking", reference, token] });
    }
  }, [paymentQuery.data?.status, queryClient, reference, token]);

  if (bookingQuery.isLoading) {
    return <section className="py-24"><Container><p className="text-text-muted" role="status">Loading your booking confirmation…</p></Container></section>;
  }

  if (bookingQuery.isError || !bookingQuery.data) {
    return <section className="min-h-[60vh] py-24"><Container><div className="mx-auto max-w-xl text-center"><p className="text-sm font-bold uppercase tracking-[0.16em] text-secondary">KPX Academy</p><h1 className="mt-3 font-heading text-3xl font-bold text-primary">Confirmation link unavailable</h1><p className="mt-4 leading-7 text-text-muted">We could not retrieve this private booking. Use the complete link from your booking email or verify your booking reference to request a new access link.</p><Link to="/workshops/track-booking" className="mt-6 inline-flex font-semibold text-secondary underline">Track a booking</Link></div></Container></section>;
  }

  const booking = bookingQuery.data;
  const payment = paymentQuery.data;
  const confirmed = booking.status === "CONFIRMED" || booking.status === "IN_PROGRESS" || booking.status === "COMPLETED";
  const paymentRequiresReview = Boolean(payment?.workshopPaymentNeedsReview);
  const paymentVerified = payment?.status === "SUCCESS" && !paymentRequiresReview;
  const pending = paymentQuery.isLoading || (paymentVerified && !confirmed);

  return (
    <section className="min-h-[65vh] bg-background py-12 sm:py-20">
      <Container>
        <main className="mx-auto max-w-2xl rounded-card border border-border bg-white p-6 shadow-sm sm:p-10">
          <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${confirmed ? "bg-emerald-50 text-emerald-700" : paymentRequiresReview || paymentQuery.isError ? "bg-amber-50 text-amber-700" : "bg-background text-secondary"}`}>
            {confirmed ? <CheckCircle2 size={32} /> : paymentRequiresReview || paymentQuery.isError ? <AlertCircle size={32} /> : pending ? <Clock3 size={32} /> : <CreditCard size={32} />}
          </div>
          <p className="mt-6 text-center text-xs font-bold uppercase tracking-[0.18em] text-secondary">KPX Academy · Creative workshops</p>
          <h1 className="mt-3 text-center font-heading text-3xl font-bold text-primary sm:text-4xl">
            {confirmed ? "Your workshop is confirmed" : paymentRequiresReview ? "Payment received — review required" : paymentQuery.isError ? "We could not verify your payment yet" : payment?.status === "FAILED" || payment?.status === "ABANDONED" ? "Payment not completed" : "Confirming your workshop booking"}
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-center text-sm leading-7 text-text-muted" role="status" aria-live="polite">
            {confirmed
              ? "Your payment has been verified and KPX Academy has confirmed this booking. Keep this page for your booking details."
              : paymentRequiresReview
                ? "Paystack reports a successful payment, but the booking could not be automatically confirmed. Do not pay again. Contact KPX Academy and quote the references below."
                : paymentQuery.isError
                  ? "The payment result could not be retrieved. This does not mean the payment failed. Check again before attempting another payment."
                  : payment?.status === "FAILED" || payment?.status === "ABANDONED"
                    ? "The payment has not been confirmed. You can return to your private booking page to review the proposal and next steps."
                    : paymentReference
                      ? "We are checking the payment directly with the payment provider. Your booking is not confirmed until the server records the verified result."
                      : "Your booking details are available below. A payment reference is required to verify a payment made through this return link."}
          </p>

          <section className="mt-8 rounded-control bg-background p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-text-muted">Booking reference</span>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary">{booking.status.replaceAll("_", " ")}</span>
            </div>
            <p className="mt-1 break-all font-heading text-xl font-bold text-primary">{booking.publicReference}</p>
            <dl className="mt-4 divide-y divide-border text-sm">
              <div className="flex justify-between gap-4 py-3"><dt className="text-text-muted">Workshop</dt><dd className="text-right font-semibold text-primary">{booking.workshopTitle}</dd></div>
              <div className="flex justify-between gap-4 py-3"><dt className="text-text-muted">Participants</dt><dd className="text-right font-semibold text-primary">{booking.participantCount}</dd></div>
              <div className="flex justify-between gap-4 py-3"><dt className="text-text-muted">Event date</dt><dd className="text-right font-semibold text-primary">{dateTime(booking.eventDate)}</dd></div>
              {booking.proposal && <div className="flex justify-between gap-4 py-3"><dt className="text-text-muted">Agreed proposal amount</dt><dd className="text-right font-semibold text-primary">{money(booking.proposal.price, booking.proposal.currency)}</dd></div>}
              {paymentReference && <div className="flex justify-between gap-4 py-3"><dt className="text-text-muted">Payment reference</dt><dd className="max-w-[65%] break-all text-right font-semibold text-primary">{paymentReference}</dd></div>}
              {payment && <div className="flex justify-between gap-4 py-3"><dt className="text-text-muted">Payment status</dt><dd className="text-right font-semibold text-primary">{payment.status.replaceAll("_", " ")}</dd></div>}
            </dl>
          </section>

          {booking.proposal?.details && <section className="mt-5 rounded-control border border-border p-5"><h2 className="font-heading text-lg font-bold text-primary">Agreed workshop scope</h2><p className="mt-2 whitespace-pre-line text-sm leading-7 text-text-muted">{booking.proposal.details}</p></section>}

          {paymentQuery.isError && <button type="button" onClick={() => paymentQuery.refetch()} className="mt-6 min-h-12 w-full rounded-control border border-secondary px-5 py-3 text-sm font-semibold text-secondary">Retry payment verification</button>}
          {payment && payment.status !== "SUCCESS" && <button type="button" onClick={() => paymentQuery.refetch()} className="mt-6 min-h-12 w-full rounded-control border border-secondary px-5 py-3 text-sm font-semibold text-secondary">Check payment again</button>}
          {paymentRequiresReview && <div className="mt-6 rounded-control border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"><strong>Do not make another payment.</strong> Contact the academy so the team can reconcile this payment against your booking.</div>}
          {confirmed && <div className="mt-6 rounded-control border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900"><div className="flex items-center gap-2 font-semibold"><ShieldCheck size={18} /> Booking confirmation</div><p className="mt-2">Your booking status is confirmed in the academy system. The academy will contact you if any further arrangements are required.</p></div>}

          <div className="mt-8 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row">
            <Link to={`/workshops/access/${encodeURIComponent(reference)}/${encodeURIComponent(token)}`} className="inline-flex min-h-12 flex-1 items-center justify-center rounded-control bg-secondary px-5 py-3 text-sm font-semibold text-white">View full booking</Link>
            <Link to="/workshops/book" className="inline-flex min-h-12 flex-1 items-center justify-center rounded-control border border-border px-5 py-3 text-sm font-semibold text-primary">Creative workshops</Link>
          </div>
          <p className="mt-6 text-center text-xs leading-6 text-text-muted">This page displays the booking state held by KPX Academy. A successful browser redirect alone is never treated as proof of payment.</p>
        </main>
      </Container>
    </section>
  );
};
