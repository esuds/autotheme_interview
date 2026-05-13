export type Game = {
  trackId: number;
  name: string;
  description: string;
  genre: string;
  iconUrl: string;
  screenshotUrls: string[];
};

export type Theme = {
  name: string;
  colors: {
    primary: string;
    secondary: string;
    background: string;
    text: string;
    accent: string;
  };
  fonts: {
    heading: string;
    body: string;
  };
  hero: {
    tagline: string;
    imageUrl: string;
  };
};

export type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  emoji: string;
};
