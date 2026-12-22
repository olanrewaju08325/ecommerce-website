import { useState, useEffect, useCallback } from 'react';
import { X, ArrowLeft, Layers, Plus, GripVertical } from 'lucide-react';
import { formatNaira } from '../../lib/utils';
import { Link, useNavigate } from 'react-router';
import { DndProvider, useDrag, useDrop } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';

const ITEM_TYPE = 'COMPARISON_ITEM';

interface DraggableHeaderProps {
  item: any;
  index: number;
  moveItem: (dragIndex: number, hoverIndex: number) => void;
  removeItem: (id: string) => void;
  navigate: (path: string) => void;
}

function DraggableHeader({ item, index, moveItem, removeItem, navigate }: DraggableHeaderProps) {
  const [, ref] = useDrag({
    type: ITEM_TYPE,
    item: { index },
  });

  const [, drop] = useDrop({
    accept: ITEM_TYPE,
    hover: (draggedItem: { index: number }) => {
      if (draggedItem.index !== index) {
        moveItem(draggedItem.index, index);
        draggedItem.index = index;
      }
    },
  });

  return (
    <th 
      ref={(node) => {
        if (node) {
          ref(drop(node));
        }
      }}
      className="p-4 sm:p-8 min-w-[200px] sm:min-w-[260px] md:min-w-[300px] relative group border-l border-gray-100 cursor-move bg-white hover:bg-gray-50 transition-colors"
    >
      <div className="absolute top-4 left-4 p-2 text-gray-500 opacity-70 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity" aria-hidden="true">
        <GripVertical className="w-4 h-4" />
      </div>
      <button 
        onClick={() => removeItem(item.id)}
        className="absolute top-4 right-4 p-2 bg-gray-50 text-gray-400 rounded-full hover:bg-rose-50 hover:text-rose-500 transition-all shadow-sm"
      >
        <X className="w-4 h-4" />
      </button>
      <div className="flex flex-col items-center select-none">
        <img src={item.image_url} alt={item.name} className="w-40 h-40 object-contain mb-4 pointer-events-none" />
        <h3 className="text-lg font-bold text-gray-900 text-center line-clamp-2">{item.name}</h3>
        <button 
          onClick={(e) => { e.stopPropagation(); navigate(`/product/${item.id}`); }}
          className="mt-4 px-4 py-2 bg-primary/10 text-primary text-xs font-bold rounded-full hover:bg-primary hover:text-primary-foreground transition-all"
        >
          View Details
        </button>
      </div>
    </th>
  );
}

export function Comparison() {
  const [items, setItems] = useState<any[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    try {
      const saved = localStorage.getItem('lima_comparison');
      if (saved) setItems(JSON.parse(saved));
    } catch {
      setItems([]);
    }
  }, []);

  const removeItem = (id: string) => {
    const updated = items.filter(i => i.id !== id);
    setItems(updated);
    localStorage.setItem('lima_comparison', JSON.stringify(updated));
  };

  const moveItem = useCallback((dragIndex: number, hoverIndex: number) => {
    setItems((prevItems) => {
      const updatedItems = [...prevItems];
      const [draggedItem] = updatedItems.splice(dragIndex, 1);
      updatedItems.splice(hoverIndex, 0, draggedItem);
      localStorage.setItem('lima_comparison', JSON.stringify(updatedItems));
      return updatedItems;
    });
  }, []);

  const attributes = [
    { label: 'Price', key: 'price', format: (v: any) => formatNaira(v) },
    { label: 'Category', key: 'category' },
    { label: 'Rating', key: 'rating', format: (v: any) => `${v} / 5` },
    { label: 'Availability', key: 'stock_quantity', format: (v: any) => v > 0 ? `In Stock (${v})` : 'Out of Stock' },
    { label: 'Tags', key: 'tags', format: (v: any) => v?.join(', ') || 'None' }
  ];

  if (items.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <div className="w-20 h-20 bg-gray-100 rounded-3xl flex items-center justify-center mb-6">
          <Layers className="w-10 h-10 text-gray-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">No items to compare</h2>
        <p className="text-gray-500 mb-8 max-w-xs text-center font-medium">Add products from their detail pages to compare them here side-by-side.</p>
        <Link to="/shop" className="px-8 py-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-2xl font-bold shadow-xl shadow-primary/20 transition-all">
          Explore Products
        </Link>
      </div>
    );
  }

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="min-h-screen pb-20">
        <div className="bg-white border-b border-gray-100 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <Link to="/shop" className="inline-flex items-center text-sm font-bold text-gray-400 hover:text-primary mb-4 transition-colors">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Shop
            </Link>
            <h1 className="text-4xl font-black text-gray-900 leading-none">Product Comparison</h1>
            <p className="text-gray-500 mt-2 font-medium">Compare features and prices side-by-side</p>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="overflow-x-auto rounded-[40px] shadow-2xl shadow-gray-200/50 border border-gray-100 bg-white">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="p-4 sm:p-8 w-36 sm:w-52 md:w-64 bg-gray-50/50 font-black text-xs uppercase tracking-widest text-gray-400">Features</th>
                  {items.map((item, index) => (
                    <DraggableHeader 
                      key={item.id} 
                      item={item} 
                      index={index} 
                      moveItem={moveItem} 
                      removeItem={removeItem} 
                      navigate={navigate} 
                    />
                  ))}
                  {items.length < 4 && (
                    <th className="p-4 sm:p-8 border-l border-gray-100 bg-gray-50/20">
                      <Link to="/shop" className="flex flex-col items-center justify-center space-y-3 opacity-50 hover:opacity-100 transition-opacity">
                        <div className="w-12 h-12 rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center">
                          <Plus className="w-6 h-6 text-gray-400" />
                        </div>
                        <span className="text-xs font-bold text-gray-400">Add Product</span>
                      </Link>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {attributes.map((attr, idx) => (
                  <tr key={attr.label} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/30'}>
                    <td className="p-4 sm:p-8 font-bold text-xs sm:text-sm text-gray-500 border-b border-gray-100">{attr.label}</td>
                    {items.map(item => (
                      <td key={item.id} className="p-4 sm:p-8 border-l border-b border-gray-100 text-xs sm:text-sm font-semibold text-gray-900">
                        {attr.format ? attr.format(item[attr.key]) : item[attr.key] || '—'}
                      </td>
                    ))}
                    {items.length < 4 && <td className="border-l border-b border-gray-100 bg-transparent"></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DndProvider>
  );
}
