import type { Opinion } from "../types";

function Review({ review }: { review: Opinion }) {
  return (
    <figure className="home-review">
      <p className="home-review-rating">{review.estrellas} de 5 estrellas · Google</p>
      <blockquote>
        <p>“{review.texto}”</p>
      </blockquote>
      <figcaption>
        {review.perfilUrl ? (
          <a href={review.perfilUrl} target="_blank" rel="noopener noreferrer">{review.autor}</a>
        ) : review.autor}
        {review.ubicacion && <span> · {review.ubicacion}</span>}
      </figcaption>
    </figure>
  );
}

export default function ReviewsFeed({ reviews }: { reviews: Opinion[] }) {
  const [first, ...more] = reviews;
  if (!first) return null;

  return (
    <>
      <Review review={first} />
      {more.length > 0 && (
        <details className="home-more-reviews">
          <summary>Ver más opiniones</summary>
          {more.map((review) => <Review key={review.id} review={review} />)}
        </details>
      )}
    </>
  );
}
