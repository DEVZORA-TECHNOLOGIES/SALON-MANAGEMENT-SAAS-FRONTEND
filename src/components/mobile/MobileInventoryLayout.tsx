import React from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Package, 
  AlertTriangle, 
  TrendingUp, 
  TrendingDown, 
  Box, 
  DollarSign, 
  Calendar, 
  Tag, 
  BarChart3, 
  Receipt, 
  RefreshCw, 
  ShoppingCart, 
  X, 
  Minus, 
  CreditCard, 
  Users, 
  User, 
  Clock, 
  Check,
  Eye
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface InventoryItem {
  id: string;
  name: string;
  current_stock: number;
  min_stock_level: number;
  max_stock_level: number;
  unit_price: number;
  expiry_date: string | null;
  supplier: string | null;
  barcode: string | null;
  category_id: string | null;
  created_at: string;
  created_by: string;
  category?: {
    name: string;
  } | null;
}

interface MobileInventoryLayoutProps {
  // Inventory data
  inventoryItems: InventoryItem[];
  filteredItems: InventoryItem[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
  categories: Array<{ id: string; name: string; description: string | null }>;
  
  // Handlers
  openDialog: (item?: InventoryItem) => void;
  handleEdit: (item: InventoryItem) => void;
  openDeleteDialog: (item: InventoryItem) => void;
  handleViewHistory: (item: InventoryItem) => void;
  handleAddStock: (item: InventoryItem) => void;
  handleRemoveStock: (item: InventoryItem) => void;
  fetchData: () => void;
  
  // Stats
  totalItems: number;
  lowStockItems: number;
  totalValue: number;
  outOfStockItems: number;
}

export function MobileInventoryLayout({
  inventoryItems,
  filteredItems,
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory,
  categories,
  openDialog,
  handleEdit,
  openDeleteDialog,
  handleViewHistory,
  handleAddStock,
  handleRemoveStock,
  fetchData,
  totalItems,
  lowStockItems,
  totalValue,
  outOfStockItems
}: MobileInventoryLayoutProps) {
  const isMobile = useIsMobile();

  if (!isMobile) {
    return null; // This component is only for mobile
  }

  const getStockStatus = (item: InventoryItem) => {
    if (item.current_stock === 0) {
      return { status: 'out', color: 'bg-red-100 text-red-800 border-red-200', text: 'Out of Stock' };
    } else if (item.current_stock <= item.min_stock_level) {
      return { status: 'low', color: 'bg-yellow-100 text-yellow-800 border-yellow-200', text: 'Low Stock' };
    } else if (item.current_stock >= item.max_stock_level) {
      return { status: 'high', color: 'bg-green-100 text-green-800 border-green-200', text: 'High Stock' };
    } else {
      return { status: 'normal', color: 'bg-blue-100 text-blue-800 border-blue-200', text: 'In Stock' };
    }
  };

  const isExpiringSoon = (expiryDate: string | null) => {
    if (!expiryDate) return false;
    const expiry = new Date(expiryDate);
    const now = new Date();
    const daysUntilExpiry = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return daysUntilExpiry <= 30 && daysUntilExpiry >= 0;
  };

  return (
    <div className="space-y-4 p-4 w-full max-w-full overflow-x-hidden">
      {/* Mobile Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold text-primary">Inventory</h1>
          <p className="text-sm text-gray-600">Manage salon inventory</p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={fetchData}
            size="sm"
            variant="outline"
            className="text-primary border-primary/20 hover:bg-primary/10"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button
            onClick={() => openDialog()}
            size="sm"
            className="bg-primary hover:bg-primary/90 text-white"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Mobile Stats Cards */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-blue-600" />
            <span className="text-xs font-medium text-gray-600">Total Items</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {totalItems}
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-yellow-600" />
            <span className="text-xs font-medium text-gray-600">Low Stock</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {lowStockItems}
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-green-600" />
            <span className="text-xs font-medium text-gray-600">Total Value</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {formatCurrency(totalValue)}
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <X className="h-4 w-4 text-red-600" />
            <span className="text-xs font-medium text-gray-600">Out of Stock</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {outOfStockItems}
          </div>
        </Card>
      </div>

      {/* Mobile Search and Filter */}
      <div className="space-y-3 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search inventory..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </div>
        
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
        >
          <option value="all">All Categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      {/* Mobile Inventory Cards */}
      <div className="space-y-3">
        {filteredItems.map((item) => {
          const stockStatus = getStockStatus(item);
          const expiringSoon = isExpiringSoon(item.expiry_date);
          
          return (
            <Card key={item.id} className="p-4">
              <CardHeader className="p-0 pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-base font-semibold text-gray-900 truncate">
                      {item.name}
                    </CardTitle>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge className={stockStatus.color}>
                        {stockStatus.text}
                      </Badge>
                      {expiringSoon && (
                        <Badge className="bg-orange-100 text-orange-800 border-orange-200">
                          Expiring Soon
                        </Badge>
                      )}
                      {item.category && (
                        <Badge variant="outline" className="text-xs">
                          {item.category.name}
                        </Badge>
                      )}
                    </div>
                  </div>
                  
                  {/* Mobile Action Menu */}
                  <div className="flex items-center gap-1 ml-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleAddStock(item)}
                      className="h-8 w-8 p-0 text-green-600 hover:text-green-700"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveStock(item)}
                      className="h-8 w-8 p-0 text-orange-600 hover:text-orange-700"
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleViewHistory(item)}
                      className="h-8 w-8 p-0"
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEdit(item)}
                      className="h-8 w-8 p-0"
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openDeleteDialog(item)}
                      className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="p-0">
                <div className="space-y-2">
                  {/* Stock Info */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center gap-2">
                      <Box className="h-4 w-4 text-gray-400" />
                      <span className="text-sm text-gray-600">Current:</span>
                      <span className="text-sm font-medium text-gray-900">
                        {item.current_stock}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-gray-400" />
                      <span className="text-sm text-gray-600">Min:</span>
                      <span className="text-sm font-medium text-gray-900">
                        {item.min_stock_level}
                      </span>
                    </div>
                  </div>
                  
                  {/* Price */}
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-600">Price:</span>
                    <span className="text-sm font-medium text-gray-900">
                      {formatCurrency(item.unit_price)}
                    </span>
                  </div>
                  
                  {/* Supplier */}
                  {item.supplier && (
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-gray-400" />
                      <span className="text-sm text-gray-600">Supplier:</span>
                      <span className="text-sm text-gray-900 truncate">
                        {item.supplier}
                      </span>
                    </div>
                  )}
                  
                  {/* Expiry Date */}
                  {item.expiry_date && (
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-gray-400" />
                      <span className="text-sm text-gray-600">Expires:</span>
                      <span className={`text-sm font-medium ${expiringSoon ? 'text-orange-600' : 'text-gray-900'}`}>
                        {new Date(item.expiry_date).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                  
                  {/* Barcode */}
                  {item.barcode && (
                    <div className="flex items-center gap-2">
                      <Tag className="h-4 w-4 text-gray-400" />
                      <span className="text-sm text-gray-600">Barcode:</span>
                      <span className="text-sm text-gray-900 font-mono">
                        {item.barcode}
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Empty State */}
      {filteredItems.length === 0 && (
        <div className="text-center py-8">
          <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No items found</h3>
          <p className="text-gray-600 mb-4">
            {searchQuery || selectedCategory !== 'all' 
              ? 'Try adjusting your search or filter' 
              : 'Get started by adding inventory items'
            }
          </p>
          <Button onClick={() => openDialog()} className="bg-primary hover:bg-primary/90">
            <Plus className="mr-2 h-4 w-4" />
            Add Item
          </Button>
        </div>
      )}
    </div>
  );
}






