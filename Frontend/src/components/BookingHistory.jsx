import { useEffect, useState } from "react";
import { api, bearer } from "../api";

export default function BookingHistory({ token, revision }) {
  const [bookings, setBookings] = useState([]);
  const [status, setStatus] = useState("loading");
  useEffect(() => {
    let active = true;
    setStatus("loading");
    api.get("/api/user/booking", bearer(token)).then(response => {
      if (!active) return;
      setBookings(response.data.bookings);
      setStatus("ready");
    }).catch(() => {
      if (!active) return;
      setBookings([]);
      setStatus("error");
    });
    return () => { active = false; };
  }, [token, revision]);
  return (
    <section className="container" aria-label="Your demo rental requests" style={{ paddingBlock: "2rem", fontSize: "1.6rem" }}>
      <h2>Your demo rental requests</h2>
      <p>No real vehicle availability or reservation is promised.</p>
      {status === "loading" && <p>Loading requests...</p>}
      {status === "error" && <p role="alert">Requests unavailable. Sign in again if your session expired.</p>}
      {status === "ready" && bookings.length === 0 && <p>No saved requests yet.</p>}
      {status === "ready" && bookings.map(booking => (
        <article key={booking._id} style={{ border: "1px solid #ddd", padding: "1rem", marginBlock: "1rem" }}>
          <strong>{booking.carType}</strong>
          <p>{booking.pickUp} → {booking.dropOff}</p>
          <p>{new Date(booking.pickTime).toLocaleString()} – {new Date(booking.dropTime).toLocaleString()}</p>
        </article>
      ))}
    </section>
  );
}
