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
  const [imageFailed, setImageFailed] = useState(false);

  const imagePath = `${import.meta.env.BASE_URL}images/food/${image}`;

  return (
    <div
      className="
        group relative min-h-0 min-w-0 overflow-hidden
        rounded-xl bg-gradient-to-br
        from-brand-100 via-brand-50 to-neutral-200
      "
    >
      {!imageFailed && (
        <img
          src={imagePath}
          alt=""
          decoding="async"
          draggable={false}
          onError={() => setImageFailed(true)}
          className="
            block h-full w-full object-cover
            transition-transform duration-500 ease-out
            group-hover:scale-105
            motion-reduce:transition-none
            motion-reduce:transform-none
          "
        />
      )}
    </div>
  );
}

function FoodCollage() {
  return (
    <aside
      aria-hidden="true"
      className="
        sticky top-0 hidden h-screen
        overflow-hidden bg-white p-3
        lg:block
      "
    >
      <div
        className="
          grid h-full w-full grid-cols-3
          grid-rows-5 gap-2.5
          xl:gap-3
        "
      >
        {foodImages.map((image) => (
          <FoodTile key={image} image={image} />
        ))}
      </div>
    </aside>
  );
}

export default FoodCollage;
export { FoodCollage };