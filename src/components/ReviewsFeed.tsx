import { useState } from "react";
import type { Opinion } from "../types";
import googleLogo from "../assets/google-g.svg";

function Rating({ stars }: { stars: number }) {
  return (
    <span className="home-review-rating">
      <span>{stars.toLocaleString("es-CO")} de 5 estrellas</span>
      <span className="home-review-stars" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <i key={star} className={`bi bi-star${stars >= star ? "-fill" : stars >= star - .5 ? "-half" : ""}`} />
        ))}
      </span>
    </span>
  );
}

export default function ReviewsFeed({ reviews }: { reviews: Opinion[] }) {
  const [selectedId, setSelectedId] = useState<string>();
  const activeIndex = Math.max(0, reviews.findIndex((review) => review.id === selectedId));
  const review = reviews[activeIndex];

  const changeReview = (direction: -1 | 1) => {
    const nextIndex = (activeIndex + direction + reviews.length) % reviews.length;
    setSelectedId(reviews[nextIndex].id);
  };

  return (
    <>
      <div className="home-reviews-heading">
        <img src={googleLogo} width="40" height="40" alt="" />
        <div>
          <h3>Opiniones reales</h3>
          <div className="home-reviews-meta">
            {review && <span role="group" aria-label="Calificación de la reseña actual"><Rating stars={review.estrellas} /></span>}
            <span>{review ? "(Google Maps)" : "Google Maps"}</span>
          </div>
        </div>
      </div>
      {review && (
        <figure className="home-review">
          <i className="bi bi-quote home-review-quote" aria-hidden="true" />
          <blockquote>
            <p>“{review.texto}”</p>
          </blockquote>
          <figcaption className="home-review-footer">
            <div className="home-review-credit">
              <span className="home-review-avatar" aria-hidden="true">{Array.from(review.autor)[0]?.toLocaleUpperCase("es-CO")}</span>
              <div>
                <div>
                  {review.perfilUrl ? (
                    <a className="home-review-author" href={review.perfilUrl} target="_blank" rel="noopener noreferrer">{review.autor}</a>
                  ) : <strong className="home-review-author">{review.autor}</strong>}
                  {review.ubicacion && <span> · {review.ubicacion}</span>}
                </div>
                <span className="home-review-source"><i className="bi bi-geo-alt" aria-hidden="true" /> Reseña en Google Maps</span>
              </div>
            </div>
            {reviews.length > 1 && (
              <div className="home-review-controls" role="group" aria-label="Navegación de opiniones">
                <button type="button" aria-label="Opinión anterior" onClick={() => changeReview(-1)}>
                  <i className="bi bi-chevron-left" aria-hidden="true" />
                </button>
                <span aria-hidden="true">{activeIndex + 1} / {reviews.length}</span>
                <button type="button" aria-label="Siguiente opinión" onClick={() => changeReview(1)}>
                  <i className="bi bi-chevron-right" aria-hidden="true" />
                </button>
                <span className="visually-hidden" role="status" aria-atomic="true">
                  Opinión {activeIndex + 1} de {reviews.length}, {review.autor}: {review.texto}
                </span>
              </div>
            )}
          </figcaption>
        </figure>
      )}
    </>
  );
}
