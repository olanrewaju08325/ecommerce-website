export interface Product {
  id: string;
  name: string;
  price: number;
  sale_price?: number;
  description: string;
  category: string;
  image_url: string;
  rating: number;
  review_count: number;
  inStock: boolean;
  in_stock?: boolean;
  stock_quantity: number;
  tags?: string[];
  is_flash_sale?: boolean;
  flash_sale_ends_at?: string | null;
  is_preorder?: boolean;
  preorder_release_date?: string | null;
  preorder_starts_at?: string | null;
  preorder_max_per_user?: number | null;
  created_at?: string;
}

export const products: Product[] = [
  {
    id: '1',
    name: 'Premium Wireless Headphones',
    price: 375000,
    description: 'Experience crystal-clear audio with our premium wireless headphones. Features active noise cancellation, 30-hour battery life, and premium comfort padding.',
    category: 'Electronics',
    image_url: 'https://images.unsplash.com/photo-1765279339828-bb765f3631c8?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
    rating: 4.8,
    review_count: 234,
    inStock: true,
  },
  {
    id: '2',
    name: 'Smart Fitness Watch',
    price: 299000,
    description: 'Track your fitness goals with precision. Features heart rate monitoring, GPS, sleep tracking, and 7-day battery life.',
    category: 'Wearables',
    image_url: 'https://images.unsplash.com/photo-1665860455418-017fa50d29bc?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
    rating: 4.6,
    review_count: 189,
    inStock: true,
  },
  {
    id: '3',
    name: 'Modern Coffee Maker',
    price: 225000,
    description: 'Brew barista-quality coffee at home. Programmable timer, thermal carafe, and customizable brew strength.',
    category: 'Home & Kitchen',
    image_url: 'https://images.unsplash.com/photo-1771287490574-f5de29048a39?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
    rating: 4.7,
    review_count: 156,
    inStock: true,
  },
  {
    id: '4',
    name: 'Athletic Running Shoes',
    price: 195000,
    description: 'Lightweight, breathable running shoes with superior cushioning and support. Perfect for marathon training or daily jogs.',
    category: 'Sports',
    image_url: 'https://images.unsplash.com/photo-1765914448113-ebf0ce8cb918?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
    rating: 4.9,
    review_count: 312,
    inStock: true,
  },
  {
    id: '5',
    name: 'Travel Backpack Pro',
    price: 135000,
    description: 'Durable, water-resistant backpack with laptop compartment, USB charging port, and ergonomic design.',
    category: 'Accessories',
    image_url: 'https://images.unsplash.com/photo-1756037020548-add7922c8e11?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
    rating: 4.5,
    review_count: 98,
    inStock: true,
  },
  {
    id: '6',
    name: 'Minimalist Desk Lamp',
    price: 105000,
    description: 'Adjustable LED desk lamp with touch controls, 5 brightness levels, and eye-care technology.',
    category: 'Home & Office',
    image_url: 'https://images.unsplash.com/photo-1605194004886-56d82f482d53?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
    rating: 4.4,
    review_count: 76,
    inStock: true,
  },
  {
    id: '7',
    name: 'Insulated Water Bottle',
    price: 52000,
    description: 'Premium stainless steel water bottle. Keeps drinks cold for 24 hours or hot for 12 hours. BPA-free.',
    category: 'Sports',
    image_url: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
    rating: 4.7,
    review_count: 145,
    inStock: true,
  },
  {
    id: '8',
    name: 'Portable Bluetooth Speaker',
    price: 120000,
    description: 'Waterproof portable speaker with 360° sound, 12-hour battery, and deep bass boost.',
    category: 'Electronics',
    image_url: 'https://images.unsplash.com/photo-1675319245480-215961c129f1?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
    rating: 4.6,
    review_count: 203,
    inStock: true,
  },
  {
    id: '9',
    name: 'Premium Yoga Mat',
    price: 90000,
    description: 'Extra-thick, non-slip yoga mat with alignment marks. Made from eco-friendly TPE material.',
    category: 'Sports',
    image_url: 'https://images.unsplash.com/photo-1746796751590-a8c0f15d4900?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
    rating: 4.8,
    review_count: 167,
    inStock: true,
  },
  {
    id: '10',
    name: 'Adjustable Phone Stand',
    price: 37500,
    description: 'Universal phone stand with adjustable viewing angles. Compatible with all smartphones and tablets.',
    category: 'Accessories',
    image_url: 'https://images.unsplash.com/photo-1760443728221-0feabf5a0130?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
    rating: 4.3,
    review_count: 89,
    inStock: true,
  },
  {
    id: '11',
    name: 'Minimalist Journal',
    price: 30000,
    description: 'Premium dot-grid journal with thick, fountain pen-friendly paper. 240 pages of creative space.',
    category: 'Stationery',
    image_url: 'https://images.unsplash.com/photo-1620116403017-25a14ac36e80?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
    rating: 4.5,
    review_count: 112,
    inStock: true,
  },
  {
    id: '12',
    name: 'Designer Sunglasses',
    price: 240000,
    description: 'UV400 protection sunglasses with polarized lenses. Classic style meets modern protection.',
    category: 'Accessories',
    image_url: 'https://images.unsplash.com/photo-1732139637217-56c77369e25c?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
    rating: 4.7,
    review_count: 134,
    inStock: true,
  },
];

export const categories = [
  { name: 'Electronics', icon: 'Laptop' },
  { name: 'Wearables', icon: 'Watch' },
  { name: 'Home & Kitchen', icon: 'Home' },
  { name: 'Sports', icon: 'Dumbbell' },
  { name: 'Accessories', icon: 'ShoppingBag' },
  { name: 'Home & Office', icon: 'Lightbulb' },
  { name: 'Stationery', icon: 'BookOpen' },
];
