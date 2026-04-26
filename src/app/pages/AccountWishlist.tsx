import { useWishlist } from '../context/WishlistContext';
import { ProductCard } from '../components/ProductCard';

export function AccountWishlist() {
  const { wishlist } = useWishlist();

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 lg:p-8 min-h-full">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">My Wishlist</h2>
      {wishlist.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500">Your wishlist is currently empty.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {wishlist.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
