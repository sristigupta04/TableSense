import { useState } from "react";

const foodImages = [
  "pasta.jpg",
  "burger.jpg",
  "salad.jpg",
  "pizza.jpg",
  "coffee.jpg",
  "steak.jpg",
  "dessert.jpg",
  "noodles.jpg",
  "sandwich.jpg",
  "sushi.jpg",
  "pancakes.jpg",
  "rice-bowl.jpg",
  "grilled-chicken.jpg",
  "mocktail.jpg",
  "restaurant.jpg",
];

interface FoodTileProps {
  image: string;
}

function FoodTile({ image }: FoodTileProps) {
  const [failed, setFailed] = useState(false);

  const imagePath = `${import.meta.env.BASE_URL}images/food/${image}`;

  return (
    <div className="auth-food-grid__item">
      {!failed && (
        <img
          src={imagePath}
          alt=""
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

export default function FoodCollage() {
  return (
    <aside className="auth-layout__visual" aria-hidden="true">
      <div className="auth-food-grid">
        {foodImages.map((image) => (
          <FoodTile key={image} image={image} />
        ))}
      </div>
    </aside>
  );
}

export { FoodCollage };