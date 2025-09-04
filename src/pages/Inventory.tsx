import { useState, useEffect } from "react";
import { Plus, Search, Edit, Trash2, Package, AlertTriangle, TrendingUp, TrendingDown, Box, DollarSign, Calendar, Tag, BarChart3, Receipt, RefreshCw, ShoppingCart, X, Minus, CreditCard, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { InventoryReceiptDialog } from "@/components/inventory/InventoryReceiptDialog";
import { formatCurrency } from "@/lib/utils";
import { inventoryItemValidation, InventoryItemFormData } from "@/utils/validation";
import { secureFormSubmit, secureInput } from "@/utils/security";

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
}

interface Category {
  id: string;
  name: string;
  description: string | null;
}

interface Transaction {
  id: string;
  item_id: string;
  transaction_type: string;
  quantity: number;
  unit_price: number | null;
  total_amount: number | null;
  reason: string | null;
  reference_number: string | null;
  created_at: string;
  inventory_items: {
    id: string;
    name: string;
    unit_price: number;
    supplier: string | null;
    current_stock: number;
    category_id: string | null;
  };
}

// Cart interfaces
interface CartItem {
  id: string;
  name: string;
  unit_price: number;
  quantity: number;
  current_stock: number;
  supplier: string | null;
  category_id: string | null;
}

interface Cart {
  items: CartItem[];
  total: number;
  itemCount: number;
}

export default function Inventory() {
  // Add CSS animations for cart
  useEffect(() => {
    // Add custom CSS for cart animations
    const style = document.createElement('style');
    style.textContent = `
      @keyframes slideInFromRight {
        0% {
          opacity: 0;
          transform: translateX(100%);
        }
        100% {
          opacity: 1;
          transform: translateX(0);
        }
      }
      
      @keyframes slideOutToRight {
        0% {
          opacity: 1;
          transform: translateX(0);
        }
        100% {
          opacity: 0;
          transform: translateX(100%);
        }
      }
      
      .cart-item-enter {
        animation: slideInFromRight 0.3s ease-out forwards;
      }
      
      .cart-item-exit {
        animation: slideOutToRight 0.3s ease-out forwards;
      }
    `;
    document.head.appendChild(style);

    return () => {
      document.head.removeChild(style);
    };
  }, []);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isTransactionDialogOpen, setIsTransactionDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("shop");
  
  // Cart state with persistence
  const [cart, setCart] = useState<Cart>(() => {
    // Load cart from localStorage on component mount
    const savedCart = localStorage.getItem('salon-cart');
    if (savedCart) {
      try {
        const parsedCart = JSON.parse(savedCart);
        // Validate the saved cart structure and remove timestamp
        if (parsedCart.items && Array.isArray(parsedCart.items)) {
          const { lastUpdated, ...cartData } = parsedCart;
          return cartData;
        }
      } catch (error) {
        console.error('Error parsing saved cart:', error);
      }
    }
    return { items: [], total: 0, itemCount: 0 };
  });
  
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutData, setCheckoutData] = useState({
    customerName: "",
    customerPhone: "",
    paymentMethod: "cash",
    referenceNumber: "",
  });
  
  const [formData, setFormData] = useState<InventoryItemFormData>({
    name: "",
    current_stock: "0",
    min_stock_level: "0",
    max_stock_level: "0",
    unit_price: "0",
    expiry_date: "",
    supplier: "",
    barcode: "",
    category_id: "",
  });
  const [transactionData, setTransactionData] = useState({
    transaction_type: "",
    quantity: "",
    unit_price: "",
    reason: "",
    reference_number: "",
  });
  
  // Receipt dialog state
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  
  const { user } = useAuth();
  const { toast } = useToast();

  // Secure input handler with sanitization
  const handleInputChange = (field: keyof InventoryItemFormData, value: string | number) => {
    let sanitizedValue = value;
    
    if (typeof value === 'string') {
      switch (field) {
        case 'name':
        case 'supplier':
        case 'barcode':
          sanitizedValue = secureInput.string(value);
          break;
        case 'expiry_date':
          sanitizedValue = value; // Date format validation handled by Zod
          break;
        default:
          sanitizedValue = secureInput.string(value);
      }
    } else if (typeof value === 'number') {
      sanitizedValue = secureInput.number(value);
    }
    
    setFormData(prev => ({ ...prev, [field]: sanitizedValue }));
  };

  useEffect(() => {
    fetchData();
    
    // Validate cart items against current inventory after data loads
    if (cart.items.length > 0) {
      validateCartItems();
    }

    // Set up real-time subscriptions for automatic updates
    const inventoryItemsSubscription = supabase
      .channel('inventory_items_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'inventory_items'
        },
        (payload) => {
          console.log('Inventory items table changed:', payload);
          // Refresh inventory data when changes occur
          fetchData();
        }
      )
      .subscribe();

    const inventoryTransactionsSubscription = supabase
      .channel('inventory_transactions_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'inventory_transactions'
        },
        (payload) => {
          console.log('Inventory transactions table changed:', payload);
          // Refresh inventory data when transactions occur
          fetchData();
        }
      )
      .subscribe();

    const serviceProductsSubscription = supabase
      .channel('service_products_changes_inventory')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'service_products'
        },
        (payload) => {
          console.log('Service products table changed (inventory):', payload);
          // Refresh inventory data when service products change
          fetchData();
        }
      )
      .subscribe();

    const servicesSubscription = supabase
      .channel('services_changes_inventory')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'services'
        },
        (payload) => {
          console.log('Services table changed (inventory):', payload);
          // Refresh inventory data when services change
          fetchData();
        }
      )
      .subscribe();

    // Listen for custom events from other pages that indicate inventory data changes
    const handleInventoryDataChanged = (event: CustomEvent) => {
      console.log('Inventory data change detected:', event.detail);
      // Refresh inventory data when services are updated
      fetchData();
    };

    window.addEventListener('inventory-data-changed', handleInventoryDataChanged as EventListener);

    // Cleanup subscriptions and event listeners on unmount
    return () => {
      inventoryItemsSubscription.unsubscribe();
      inventoryTransactionsSubscription.unsubscribe();
      serviceProductsSubscription.unsubscribe();
      servicesSubscription.unsubscribe();
      window.removeEventListener('inventory-data-changed', handleInventoryDataChanged as EventListener);
    };
  }, []);

  // Clean up expired cart data (older than 7 days)
  useEffect(() => {
    const cleanupExpiredCart = () => {
      const cartData = localStorage.getItem('salon-cart');
      if (cartData) {
        try {
          const parsedCart = JSON.parse(cartData);
          // If cart is older than 7 days, clear it
          const cartAge = Date.now() - new Date(parsedCart.lastUpdated || 0).getTime();
          const sevenDays = 7 * 24 * 60 * 60 * 1000;
          
          if (cartAge > sevenDays) {
            localStorage.removeItem('salon-cart');
            setCart({ items: [], total: 0, itemCount: 0 });
          }
        } catch (error) {
          console.error('Error checking cart age:', error);
          localStorage.removeItem('salon-cart');
        }
      }
    };

    cleanupExpiredCart();
    // Check every hour
    const interval = setInterval(cleanupExpiredCart, 60 * 60 * 1000);
    
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      const [itemsResponse, categoriesResponse, transactionsResponse] = await Promise.all([
        supabase.from("inventory_items").select("*").order("created_at", { ascending: false }),
        supabase.from("inventory_categories").select("*").order("name"),
        supabase.from("inventory_transactions").select(`
          *,
          inventory_items(id, name, unit_price, supplier, current_stock, category_id)
        `).order("created_at", { ascending: false }).limit(50)
      ]);

      if (itemsResponse.error) throw itemsResponse.error;
      if (categoriesResponse.error) throw categoriesResponse.error;
      if (transactionsResponse.error) throw transactionsResponse.error;

      setItems(itemsResponse.data || []);
      setCategories(categoriesResponse.data || []);
      setTransactions(transactionsResponse.data || []);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast({
        title: "Error",
        description: "Failed to load inventory data",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      const itemData = {
        name: formData.name,
        current_stock: parseInt(formData.current_stock.toString()) || 0,
        min_stock_level: parseInt(formData.min_stock_level.toString()) || 0,
        max_stock_level: parseInt(formData.max_stock_level.toString()) || 100,
        unit_price: parseFloat(formData.unit_price.toString()) || 0,
        expiry_date: formData.expiry_date || null,
        supplier: formData.supplier || null,
        barcode: formData.barcode || null,
        category_id: formData.category_id || null,
      };

      if (editingItem) {
        const { error } = await supabase
          .from("inventory_items")
          .update(itemData)
          .eq("id", editingItem.id);

        if (error) throw error;
        toast({ title: "Success", description: "Item updated successfully" });
      } else {
        const { error } = await supabase
          .from("inventory_items")
          .insert({ ...itemData, created_by: user.id });

        if (error) throw error;
        toast({ title: "Success", description: "Item created successfully" });
      }

      setIsDialogOpen(false);
      setEditingItem(null);
      setFormData({
        name: "",
        current_stock: "0",
        min_stock_level: "0",
        max_stock_level: "0",
        unit_price: "0",
        expiry_date: "",
        supplier: "",
        barcode: "",
        category_id: "",
      });
      fetchData();
    } catch (error) {
      console.error("Error saving item:", error);
      toast({
        title: "Error",
        description: "Failed to save item",
        variant: "destructive",
      });
    }
  };

  const handleTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedItem) return;

    try {
      const quantity = parseInt(transactionData.quantity);
      const isStockIn = transactionData.transaction_type === 'stock_in';
      const newStock = isStockIn 
        ? selectedItem.current_stock + quantity 
        : selectedItem.current_stock - quantity;

      if (!isStockIn && newStock < 0) {
        toast({
          title: "Error",
          description: "Cannot remove more stock than available",
          variant: "destructive",
        });
        return;
      }

      // Create transaction
      const { error: transactionError } = await supabase
        .from("inventory_transactions")
        .insert({
          item_id: selectedItem.id,
          transaction_type: transactionData.transaction_type, // 'stock_in' | 'stock_out'
          quantity: quantity,
          unit_price: parseFloat(transactionData.unit_price) || null,
          total_amount: transactionData.unit_price ? parseFloat(transactionData.unit_price) * quantity : null,
          reason: transactionData.reason || null,
          reference_number: transactionData.reference_number || null,
          created_by: user.id,
        });

      if (transactionError) throw transactionError;

      // Update item stock
      const { error: updateError } = await supabase
        .from("inventory_items")
        .update({ current_stock: newStock })
        .eq("id", selectedItem.id);

      if (updateError) throw updateError;

      // Get the created transaction to show receipt
      const { data: newTransaction, error: fetchError } = await supabase
        .from("inventory_transactions")
        .select(`
          *,
          inventory_items(id, name, unit_price, supplier, current_stock, category_id)
        `)
        .eq("item_id", selectedItem.id)
        .eq("created_by", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (fetchError) {
        console.warn("Could not fetch transaction for receipt:", fetchError);
      } else {
        // Show receipt for the new transaction
        setSelectedTransaction(newTransaction);
        setIsReceiptOpen(true);
      }

      toast({ title: "Success", description: "Transaction recorded successfully" });
      setIsTransactionDialogOpen(false);
      setSelectedItem(null);
      setTransactionData({
        transaction_type: "",
        quantity: "",
        unit_price: "",
        reason: "",
        reference_number: "",
      });
      fetchData();
    } catch (error) {
      console.error("Error recording transaction:", error);
      toast({
        title: "Error",
        description: "Failed to record transaction",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this item?")) return;

    try {
      const { error } = await supabase
        .from("inventory_items")
        .delete()
        .eq("id", id);

      if (error) throw error;
      toast({ title: "Success", description: "Item deleted successfully" });
      fetchData();
    } catch (error) {
      console.error("Error deleting item:", error);
      toast({
        title: "Error",
        description: "Failed to delete item",
        variant: "destructive",
      });
    }
  };

  const openDialog = (item?: InventoryItem) => {
    if (item) {
      setEditingItem(item);
      setFormData({
        name: item.name,
        current_stock: item.current_stock.toString(),
        min_stock_level: item.min_stock_level.toString(),
        max_stock_level: item.max_stock_level.toString(),
        unit_price: item.unit_price.toString(),
        expiry_date: item.expiry_date || "",
        supplier: item.supplier || "",
        barcode: item.barcode || "",
        category_id: item.category_id || "",
      });
    } else {
      setEditingItem(null);
      setFormData({
        name: "",
        current_stock: "0",
        min_stock_level: "10",
        max_stock_level: "100",
        unit_price: "0",
        expiry_date: "",
        supplier: "",
        barcode: "",
        category_id: "",
      });
    }
    setIsDialogOpen(true);
  };

  const openTransactionDialog = (item: InventoryItem) => {
    setSelectedItem(item);
    setTransactionData({
      transaction_type: "",
      quantity: "",
      unit_price: item.unit_price.toString(),
      reason: "",
      reference_number: "",
    });
    setIsTransactionDialogOpen(true);
  };

  const openReceipt = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setIsReceiptOpen(true);
  };

  // Cart persistence helper
  const saveCartToStorage = (cartData: Cart) => {
    try {
      const cartWithTimestamp = {
        ...cartData,
        lastUpdated: new Date().toISOString()
      };
      localStorage.setItem('salon-cart', JSON.stringify(cartWithTimestamp));
    } catch (error) {
      console.error('Error saving cart to localStorage:', error);
    }
  };

  // Validate cart items against current inventory
  const validateCartItems = () => {
    if (items.length === 0 || cart.items.length === 0) return;
    
    let cartUpdated = false;
    const validatedItems = cart.items.filter(cartItem => {
      const inventoryItem = items.find(item => item.id === cartItem.id);
      
      if (!inventoryItem) {
        // Item no longer exists in inventory
        cartUpdated = true;
        return false;
      }
      
      if (inventoryItem.current_stock < cartItem.quantity) {
        // Adjust quantity to available stock
        cartUpdated = true;
        return true; // Keep item but will update quantity
      }
      
      return true;
    }).map(cartItem => {
      const inventoryItem = items.find(item => item.id === cartItem.id);
      if (inventoryItem && inventoryItem.current_stock < cartItem.quantity) {
        // Adjust quantity to available stock
        return { ...cartItem, quantity: inventoryItem.current_stock };
      }
      return cartItem;
    });
    
    if (cartUpdated) {
      const newTotal = validatedItems.reduce((sum, cartItem) => 
        sum + (cartItem.unit_price * cartItem.quantity), 0
      );
      
      const newCart = {
        items: validatedItems,
        total: newTotal,
        itemCount: validatedItems.reduce((sum, cartItem) => sum + cartItem.quantity, 0)
      };
      
      setCart(newCart);
      saveCartToStorage(newCart);
      
      if (validatedItems.length < cart.items.length) {
        toast({
          title: "Cart Updated",
          description: "Some items were removed or quantities adjusted due to stock changes",
          variant: "destructive",
        });
      }
    }
  };

  // Cart functions
  const addToCart = (item: InventoryItem) => {
    if (item.current_stock <= 0) {
      toast({
        title: "Out of Stock",
        description: `${item.name} is currently out of stock`,
        variant: "destructive",
      });
      return;
    }

    setCart(prevCart => {
      const existingItem = prevCart.items.find(cartItem => cartItem.id === item.id);
      
      if (existingItem) {
        // Check if adding more would exceed stock
        if (existingItem.quantity + 1 > item.current_stock) {
          toast({
            title: "Stock Limit Reached",
            description: `Cannot add more ${item.name}. Only ${item.current_stock} available.`,
            variant: "destructive",
          });
          return prevCart;
        }
        
        // Update existing item quantity
        const updatedItems = prevCart.items.map(cartItem =>
          cartItem.id === item.id
            ? { ...cartItem, quantity: cartItem.quantity + 1 }
            : cartItem
        );
        
        const newTotal = updatedItems.reduce((sum, cartItem) => 
          sum + (cartItem.unit_price * cartItem.quantity), 0
        );
        
        const newCart = {
          items: updatedItems,
          total: newTotal,
          itemCount: updatedItems.reduce((sum, cartItem) => sum + cartItem.quantity, 0)
        };
        saveCartToStorage(newCart);
        return newCart;
      } else {
        // Add new item to cart
        const newItem: CartItem = {
          id: item.id,
          name: item.name,
          unit_price: item.unit_price,
          quantity: 1,
          current_stock: item.current_stock,
          supplier: item.supplier,
          category_id: item.category_id,
        };
        
        const newItems = [...prevCart.items, newItem];
        const newTotal = newItems.reduce((sum, cartItem) => 
          sum + (cartItem.unit_price * cartItem.quantity), 0
        );
        
        const newCart = {
          items: newItems,
          total: newTotal,
          itemCount: newItems.reduce((sum, cartItem) => sum + cartItem.quantity, 0)
        };
        saveCartToStorage(newCart);
        return newCart;
      }
    });

    toast({
      title: "Added to Cart",
      description: `${item.name} added to cart`,
    });
  };

  const removeFromCart = (itemId: string) => {
    setCart(prevCart => {
      const updatedItems = prevCart.items.filter(item => item.id !== itemId);
      const newTotal = updatedItems.reduce((sum, cartItem) => 
        sum + (cartItem.unit_price * cartItem.quantity), 0
      );
      
      const newCart = {
        items: updatedItems,
        total: newTotal,
        itemCount: updatedItems.reduce((sum, cartItem) => sum + cartItem.quantity, 0)
      };
      saveCartToStorage(newCart);
      return newCart;
    });
  };

  const updateCartItemQuantity = (itemId: string, newQuantity: number) => {
    if (newQuantity <= 0) {
      removeFromCart(itemId);
      return;
    }

    setCart(prevCart => {
      const updatedItems = prevCart.items.map(item => {
        if (item.id === itemId) {
          // Check if new quantity exceeds stock
          if (newQuantity > item.current_stock) {
            toast({
              title: "Stock Limit Reached",
              description: `Cannot add more ${item.name}. Only ${item.current_stock} available.`,
              variant: "destructive",
            });
            return item; // Keep current quantity
          }
          return { ...item, quantity: newQuantity };
        }
        return item;
      });
      
      const newTotal = updatedItems.reduce((sum, cartItem) => 
        sum + (cartItem.unit_price * cartItem.quantity), 0
      );
      
      const newCart = {
        items: updatedItems,
        total: newTotal,
        itemCount: updatedItems.reduce((sum, cartItem) => sum + cartItem.quantity, 0)
      };
      saveCartToStorage(newCart);
      return newCart;
    });
  };

  const clearCart = () => {
    const emptyCart = { items: [], total: 0, itemCount: 0 };
    setCart(emptyCart);
    saveCartToStorage(emptyCart);
    toast({
      title: "Cart Cleared",
      description: "All items removed from cart",
    });
  };

  const handleCheckout = async () => {
    if (cart.items.length === 0) {
      toast({
        title: "Empty Cart",
        description: "Please add items to cart before checkout",
        variant: "destructive",
      });
      return;
    }

    if (!checkoutData.customerName.trim()) {
      toast({
        title: "Customer Name Required",
        description: "Please enter customer name",
        variant: "destructive",
      });
      return;
    }

    try {
      // Process each item in cart
      for (const cartItem of cart.items) {
        // Create inventory transaction for stock out
        const { error: transactionError } = await supabase
          .from("inventory_transactions")
          .insert({
            item_id: cartItem.id,
            transaction_type: 'stock_out',
            quantity: cartItem.quantity,
            unit_price: cartItem.unit_price,
            total_amount: cartItem.unit_price * cartItem.quantity,
            reason: `Sale to ${checkoutData.customerName}`,
            reference_number: checkoutData.referenceNumber || `SALE-${Date.now()}`,
            created_by: user?.id,
          });

        if (transactionError) throw transactionError;

        // Update inventory stock
        const { error: updateError } = await supabase
          .from("inventory_items")
          .update({ 
            current_stock: cartItem.current_stock - cartItem.quantity 
          })
          .eq("id", cartItem.id);

        if (updateError) throw updateError;
      }

      toast({
        title: "Sale Completed",
        description: `Successfully sold ${cart.itemCount} items for ${formatCurrency(cart.total)}`,
      });

      // Clear cart and close checkout
      clearCart();
      setIsCheckoutOpen(false);
      setCheckoutData({
        customerName: "",
        customerPhone: "",
        paymentMethod: "cash",
        referenceNumber: "",
      });

      // Refresh inventory data
      fetchData();

    } catch (error) {
      console.error("Error during checkout:", error);
      toast({
        title: "Checkout Error",
        description: "Failed to complete sale. Please try again.",
        variant: "destructive",
      });
    }
  };

  const filteredItems = items.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.supplier && item.supplier.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const lowStockItems = items.filter(item => item.current_stock <= item.min_stock_level);
  const expiringSoonItems = items.filter(item => {
    if (!item.expiry_date) return false;
    const expiryDate = new Date(item.expiry_date);
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    return expiryDate <= thirtyDaysFromNow && expiryDate >= new Date();
  });

  const getStockBadge = (item: InventoryItem) => {
    if (item.current_stock <= item.min_stock_level) {
      return <Badge variant="destructive">Low Stock</Badge>;
    } else if (item.current_stock >= item.max_stock_level) {
      return <Badge variant="secondary">Max Stock</Badge>;
    } else {
      return <Badge variant="default">In Stock</Badge>;
    }
  };

  const getStockStatusBadge = (currentStock: number, minStock: number) => {
    if (currentStock <= 0) {
      return <Badge className="bg-destructive text-destructive-foreground border-destructive hover:bg-destructive/90 transition-colors">Out of Stock</Badge>;
    } else if (currentStock <= minStock) {
      return <Badge className="bg-medium-gray text-pure-white border-medium-gray hover:bg-medium-gray/90 transition-colors">Low Stock</Badge>;
    } else {
      return <Badge className="bg-accent text-accent-foreground border-accent hover:bg-accent/90 transition-colors">In Stock</Badge>;
    }
  };

  const getTransactionTypeBadge = (type: string) => {
    switch (type) {
      case 'stock_in':
        return <Badge className="bg-accent text-accent-foreground border-accent hover:bg-accent/90 transition-colors">📥 Stock In</Badge>;
      case 'stock_out':
        return <Badge className="bg-destructive text-destructive-foreground border-destructive hover:bg-destructive/90 transition-colors">📤 Stock Out</Badge>;
      case 'adjustment':
        return <Badge className="bg-primary text-primary-foreground border-primary hover:bg-primary/90 transition-colors">⚖ Adjustment</Badge>;
      default:
        return <Badge className="bg-light-cream text-dark-gray border-light-cream">{type}</Badge>;
    }
  };

  const getCategoryBadge = (categoryName: string) => {
    const categoryColors: { [key: string]: string } = {
      'hair care': 'bg-primary text-primary-foreground border-primary',
      'styling': 'bg-accent text-accent-foreground border-accent',
      'tools': 'bg-dark-brown text-pure-white border-dark-brown',
      'chemicals': 'bg-cream text-dark-gray border-cream',
      'accessories': 'bg-medium-gray text-pure-white border-medium-gray',
      'supplies': 'bg-light-gray text-dark-gray border-light-gray',
      'products': 'bg-light-cream text-dark-gray border-light-cream',
      'equipment': 'bg-off-white text-dark-gray border-off-white',
    };
    
    const colorClass = categoryColors[categoryName.toLowerCase()] || 'bg-light-gray text-dark-gray border-light-gray';
    return <Badge className={`${colorClass} hover:opacity-80 transition-opacity`}>{categoryName}</Badge>;
  };



  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-primary">
            Inventory
          </h1>
          <p className="text-dark-gray font-medium">Manage salon inventory, stock levels, and transactions</p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            onClick={() => {
              fetchData();
              toast({
                title: "🔄 Refreshed",
                description: "Inventory data refreshed successfully",
              });
            }}
            variant="outline"
            className="border-2 border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          <Button 
            variant="outline"
            onClick={() => setIsTransactionDialogOpen(true)}
            className="border-2 border-accent/20 text-accent hover:bg-accent/10 hover:border-accent/30"
          >
            <BarChart3 className="mr-2 h-4 w-4" />
            Record Transaction
          </Button>
          
          {/* Shopping Cart Button */}
          <Button 
            onClick={() => setIsCartOpen(true)}
            variant="outline"
            className="border-2 border-medium-gray/20 text-medium-gray hover:bg-medium-gray/10 hover:border-medium-gray/30 relative"
          >
            <ShoppingCart className="mr-2 h-4 w-4" />
            Cart
            {cart.itemCount > 0 && (
              <Badge className="ml-2 bg-primary text-primary-foreground text-xs px-2 py-0.5 rounded-full">
                {cart.itemCount}
              </Badge>
            )}
          </Button>
          
          <Button 
            onClick={() => setIsDialogOpen(true)}
            className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg"
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Item
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 bg-gradient-to-r from-cream to-light-cream p-2 border-2 border-cream/50 shadow-lg rounded-lg">
          <TabsTrigger 
            value="inventory" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xl data-[state=active]:border-2 data-[state=active]:border-primary/30 font-bold text-dark-gray hover:bg-primary/10 hover:text-primary transition-all duration-200 rounded-md border-2 border-transparent"
          >
            <Package className="mr-2 h-5 w-5" />
            <span className="font-semibold">Inventory Items</span>
          </TabsTrigger>
          <TabsTrigger 
            value="shop" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xl data-[state=active]:border-2 data-[state=active]:border-primary/30 font-bold text-dark-gray hover:bg-primary/10 hover:text-primary transition-all duration-200 rounded-md border-2 border-transparent"
          >
            <ShoppingCart className="mr-2 h-5 w-5" />
            <span className="font-semibold">Shop</span>
          </TabsTrigger>
          <TabsTrigger 
            value="transactions" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xl data-[state=active]:border-2 data-[state=active]:border-primary/30 font-bold text-dark-gray hover:bg-primary/10 hover:text-primary transition-all duration-200 rounded-md border-2 border-transparent"
          >
            <BarChart3 className="mr-2 h-5 w-5" />
            <span className="font-semibold">Transactions</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="inventory" className="mt-6">
          <Card className="border-2 border-primary/20 shadow-xl bg-gradient-to-br from-pure-white to-primary/8">
            <CardHeader className="bg-gradient-to-r from-primary/15 to-accent/15 border-b-2 border-primary/30 shadow-md">
              <CardTitle className="text-primary font-bold text-2xl flex items-center gap-3">
                <Package className="h-6 w-6" />
                Inventory Management
              </CardTitle>
              <CardDescription className="text-dark-gray font-semibold text-base">
                Monitor stock levels, add new items, and manage your inventory
              </CardDescription>
              <div className="flex items-center space-x-3 mt-4">
                <div className="flex items-center space-x-2 bg-primary/10 px-3 py-2 rounded-lg border-2 border-primary/20">
                  <Search className="h-5 w-5 text-primary" />
                  <Input
                    placeholder="Search inventory..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="max-w-sm border-2 border-primary/30 focus:border-primary focus:ring-primary bg-pure-white shadow-sm"
                  />
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <div className="flex items-center gap-2 bg-accent/10 px-3 py-2 rounded-lg border-2 border-accent/20">
                    <AlertTriangle className="h-4 w-4 text-accent" />
                    <span className="font-semibold text-accent">{lowStockItems.length} Low Stock</span>
                  </div>
                  <div className="flex items-center gap-2 bg-medium-gray/10 px-3 py-2 rounded-lg border-2 border-medium-gray/20">
                    <Calendar className="h-4 w-4 text-medium-gray" />
                    <span className="font-semibold text-medium-gray">{expiringSoonItems.length} Expiring Soon</span>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gradient-to-r from-primary/10 to-accent/10 hover:bg-gradient-to-r hover:from-primary/20 hover:to-accent/20">
                      <TableHead className="text-primary font-bold">Item</TableHead>
                      <TableHead className="text-primary font-bold">Category</TableHead>
                      <TableHead className="text-primary font-bold">Stock Level</TableHead>
                      <TableHead className="text-primary font-bold">Status</TableHead>
                      <TableHead className="text-primary font-bold">Unit Price</TableHead>
                      <TableHead className="text-primary font-bold">Expiry Date</TableHead>
                      <TableHead className="text-primary font-bold text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredItems.map((item) => (
                      <TableRow key={item.id} className="hover:bg-primary/5 border-b border-primary/10 hover:border-b-primary/20 transition-all">
                        <TableCell>
                          <div className="space-y-1">
                            <div className="font-semibold text-dark-gray">{item.name}</div>
                            {item.supplier && (
                              <div className="text-sm text-medium-gray flex items-center gap-2">
                                <Tag className="h-3 w-3 text-accent" />
                                {item.supplier}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {item.category_id ? (
                            getCategoryBadge(categories.find(c => c.id === item.category_id)?.name || 'Unknown')
                          ) : (
                            <span className="text-medium-gray">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="text-sm font-medium text-dark-gray">
                              {item.current_stock} / {item.max_stock_level}
                            </div>
                            <div className="text-xs text-medium-gray">
                              Min: {item.min_stock_level}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {getStockStatusBadge(item.current_stock, item.min_stock_level)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <DollarSign className="h-4 w-4 text-accent" />
                            <span className="font-bold text-accent">{formatCurrency(item.unit_price)}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {item.expiry_date ? (
                            <div className="flex items-center gap-2">
                              <Calendar className="h-4 w-4 text-primary" />
                              <span className="text-sm text-dark-gray">{formatDate(item.expiry_date)}</span>
                            </div>
                          ) : (
                            <span className="text-medium-gray">-</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end space-x-2">
                            {/* Add to Cart Button */}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => addToCart(item)}
                              disabled={item.current_stock <= 0}
                              className="text-primary hover:text-primary/80 hover:bg-primary/10 border border-primary/20 disabled:opacity-50 disabled:cursor-not-allowed"
                              title={item.current_stock <= 0 ? "Out of Stock" : "Add to Cart"}
                            >
                              <ShoppingCart className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedItem(item);
                                setIsTransactionDialogOpen(true);
                              }}
                              className="text-primary hover:text-primary/80 hover:bg-primary/10 border border-primary/20"
                            >
                              <BarChart3 className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openDialog(item)}
                              className="text-medium-gray hover:text-medium-gray/80 hover:bg-medium-gray/10 border border-medium-gray/20"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(item.id)}
                              className="text-destructive hover:text-destructive/80 hover:bg-destructive/10 border border-destructive/20"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredItems.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8 text-medium-gray">
                          <div className="flex flex-col items-center gap-2">
                            <Box className="h-12 w-12 text-light-gray" />
                            <p>No inventory items found</p>
                            <p className="text-sm">Start by adding your first inventory item</p>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="shop" className="mt-6">
          <Card className="border-2 border-accent/40 shadow-xl bg-gradient-to-br from-pure-white to-accent/20">
            <CardHeader className="bg-gradient-to-r from-accent/25 to-cream/25 border-b-2 border-accent/50 shadow-md">
              <CardTitle className="text-accent font-bold text-2xl flex items-center gap-3">
                <ShoppingCart className="h-6 w-6" />
                Product Shop
              </CardTitle>
              <CardDescription className="text-dark-gray font-semibold text-base">
                Browse and purchase products from your inventory
              </CardDescription>
              <div className="flex items-center justify-between mt-4">
                <div className="flex items-center space-x-2 bg-accent/15 px-3 py-2 rounded-lg border-2 border-accent/30">
                  <Search className="h-5 w-5 text-accent" />
                  <Input
                    placeholder="Search products..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="max-w-sm border-2 border-accent/40 focus:border-accent focus:ring-accent bg-pure-white shadow-sm"
                  />
                </div>
                {cart.itemCount > 0 && (
                  <div className="flex items-center gap-3">
                    <div className="bg-accent/20 px-4 py-2 rounded-lg border-2 border-accent/40">
                      <span className="font-bold text-accent">Cart: {cart.itemCount} items</span>
                    </div>
                    <div className="bg-primary/20 px-4 py-2 rounded-lg border-2 border-primary/40">
                      <span className="font-bold text-primary">Total: {formatCurrency(cart.total)}</span>
                    </div>
                    <Button
                      onClick={() => setIsCheckoutOpen(true)}
                      className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold shadow-lg border-2 border-primary/30"
                    >
                      <CreditCard className="mr-2 h-4 w-4" />
                      Checkout
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-6">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-accent"></div>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                  {filteredItems.map((item) => (
                    <div key={item.id} className="bg-pure-white border border-accent/20 rounded-lg p-4 hover:bg-accent/5 hover:border-accent/40 transition-all duration-200 shadow-sm">
                      {/* Header */}
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-dark-gray text-sm mb-1 truncate">{item.name}</h3>
                          {item.supplier && (
                            <p className="text-xs text-medium-gray truncate">{item.supplier}</p>
                          )}
                        </div>
                        <div className="ml-2 flex-shrink-0">
                          {getStockStatusBadge(item.current_stock, item.min_stock_level)}
                        </div>
                      </div>
                      
                      {/* Price */}
                      <div className="mb-3">
                        <span className="text-lg font-bold text-accent">{formatCurrency(item.unit_price)}</span>
                      </div>
                      
                      {/* Stock Info */}
                      <div className="mb-3 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-medium-gray">Stock:</span>
                          <span className="font-medium text-dark-gray">{item.current_stock}</span>
                        </div>
                        {item.expiry_date && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-medium-gray">Expires:</span>
                            <span className="font-medium text-dark-gray">{new Date(item.expiry_date).toLocaleDateString()}</span>
                          </div>
                        )}
                      </div>
                      
                      {/* Add to Cart Button */}
                      <Button
                        onClick={() => addToCart(item)}
                        disabled={item.current_stock <= 0}
                        size="sm"
                        className="w-full bg-primary hover:bg-primary/90 disabled:bg-light-gray disabled:cursor-not-allowed text-primary-foreground text-xs font-medium py-2 h-8"
                      >
                        <ShoppingCart className="mr-1 h-3 w-3" />
                        {item.current_stock <= 0 ? 'Out of Stock' : 'Add to Cart'}
                      </Button>
                    </div>
                  ))}
                  
                  {filteredItems.length === 0 && (
                    <div className="col-span-full text-center py-8">
                      <div className="flex flex-col items-center gap-3 bg-cream/20 p-6 rounded-lg border border-accent/20">
                        <ShoppingCart className="h-8 w-8 text-accent" />
                        <div className="space-y-1">
                          <p className="font-semibold text-dark-gray">No products found</p>
                          <p className="text-sm text-medium-gray">Try adjusting your search or add new inventory items</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions" className="mt-6">
          <Card className="border-2 border-medium-gray/20 shadow-xl bg-gradient-to-br from-pure-white to-medium-gray/8">
            <CardHeader className="bg-gradient-to-r from-medium-gray/15 to-cream/15 border-b-2 border-medium-gray/30 shadow-md">
              <CardTitle className="text-medium-gray font-bold text-2xl flex items-center gap-3">
                <BarChart3 className="h-6 w-6" />
                Transaction History
              </CardTitle>
              <CardDescription className="text-dark-gray font-semibold text-base">
                View all inventory transactions and stock movements
              </CardDescription>
              <div className="flex items-center gap-4 mt-4">
                <div className="bg-medium-gray/15 px-4 py-2 rounded-lg border-2 border-medium-gray/25">
                  <span className="font-bold text-medium-gray">Total Transactions: {transactions.length}</span>
                </div>
                <div className="bg-accent/15 px-4 py-2 rounded-lg border-2 border-accent/25">
                  <span className="font-bold text-accent">Stock In: {transactions.filter(t => t.transaction_type === 'stock_in').length}</span>
                </div>
                <div className="bg-primary/15 px-4 py-2 rounded-lg border-2 border-primary/25">
                  <span className="font-bold text-primary">Stock Out: {transactions.filter(t => t.transaction_type === 'stock_out').length}</span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-medium-gray"></div>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gradient-to-r from-medium-gray/15 to-cream/15 hover:bg-gradient-to-r hover:from-medium-gray/25 hover:to-cream/25 border-b-2 border-medium-gray/30">
                      <TableHead className="text-medium-gray font-bold text-base">Date</TableHead>
                      <TableHead className="text-medium-gray font-bold text-base">Item</TableHead>
                      <TableHead className="text-medium-gray font-bold text-base">Type</TableHead>
                      <TableHead className="text-medium-gray font-bold text-base">Quantity</TableHead>
                      <TableHead className="text-medium-gray font-bold text-base">Unit Price</TableHead>
                      <TableHead className="text-medium-gray font-bold text-base">Total Amount</TableHead>
                      <TableHead className="text-medium-gray font-bold text-base">Reason</TableHead>
                      <TableHead className="text-medium-gray font-bold text-base text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.map((transaction) => (
                      <TableRow key={transaction.id} className="hover:bg-medium-gray/5 border-b border-medium-gray/10 hover:border-b-medium-gray/20 transition-all">
                        <TableCell>
                          <div className="flex items-center gap-2 bg-primary/10 px-3 py-2 rounded-lg border border-primary/20">
                            <Calendar className="h-4 w-4 text-primary" />
                            <span className="text-sm font-semibold text-dark-gray">{formatDate(transaction.created_at)}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-bold text-dark-gray text-base">{transaction.inventory_items.name}</TableCell>
                        <TableCell>
                          {getTransactionTypeBadge(transaction.transaction_type)}
                        </TableCell>
                        <TableCell className="font-bold text-dark-gray text-lg">{transaction.quantity}</TableCell>
                        <TableCell>
                          {transaction.unit_price ? (
                            <div className="flex items-center gap-2 bg-accent/10 px-3 py-2 rounded-lg border border-accent/20">
                              <DollarSign className="h-4 w-4 text-accent" />
                              <span className="text-sm font-semibold text-dark-gray">{formatCurrency(transaction.unit_price)}</span>
                            </div>
                          ) : (
                            <span className="text-medium-gray">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {transaction.total_amount ? (
                            <div className="flex items-center gap-2 bg-primary/10 px-3 py-2 rounded-lg border border-primary/20">
                              <DollarSign className="h-4 w-4 text-primary" />
                              <span className="font-bold text-dark-gray text-base">{formatCurrency(transaction.total_amount)}</span>
                            </div>
                          ) : (
                            <span className="text-medium-gray">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {transaction.reason ? (
                            <span className="text-sm text-medium-gray bg-light-gray/50 px-3 py-2 rounded-lg border border-light-gray/50 font-medium">{transaction.reason}</span>
                          ) : (
                            <span className="text-medium-gray">-</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openReceipt(transaction)}
                            className="text-accent hover:text-accent/80 hover:bg-accent/15 border border-accent/20 hover:border-accent/30 transition-all duration-200"
                          >
                            <Receipt className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {transactions.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-medium-gray">
                          <div className="flex flex-col items-center gap-2">
                            <BarChart3 className="h-12 w-12 text-light-gray" />
                            <p>No transactions found</p>
                            <p className="text-sm">Transactions will appear here once recorded</p>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Right Side Panel Overlay */}
      {isDialogOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setIsDialogOpen(false)}
          />
          
          {/* Right Side Panel */}
          <div className="ml-auto h-full w-full max-w-4xl bg-white shadow-2xl transform transition-transform duration-300 ease-in-out">
            <form onSubmit={handleSubmit} className="h-full flex flex-col">
              {/* Panel Header */}
              <div className="bg-gradient-to-r from-primary/15 to-accent/15 p-6 border-b-2 border-primary/20 shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-primary">
                      {editingItem ? "Edit Item" : "Add New Item"}
                    </h2>
                    <p className="text-dark-gray font-medium mt-1">
                      {editingItem ? "Update item information" : "Add a new inventory item"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsDialogOpen(false)}
                    className="h-8 w-8 p-0 hover:bg-primary/10 text-primary hover:text-primary/80"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Panel Content */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Basic Information Card */}
                  <div className="bg-gradient-to-br from-pure-white to-primary/5 p-6 rounded-xl border-2 border-primary/10 shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="bg-primary/10 p-2 rounded-lg">
                        <Package className="h-5 w-5 text-primary" />
                      </div>
                      <h3 className="text-lg font-bold text-primary">Basic Information</h3>
                    </div>
                    <div className="space-y-4">
                      <div className="grid gap-2">
                        <Label htmlFor="name" className="text-dark-gray font-semibold">Item Name *</Label>
                        <Input
                          id="name"
                          value={formData.name}
                          onChange={(e) => handleInputChange('name', e.target.value)}
                          required
                          placeholder="Enter item name"
                          className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                        />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="grid gap-2">
                          <Label htmlFor="current_stock" className="text-dark-gray font-semibold">Current Stock</Label>
                          <Input
                            id="current_stock"
                            type="number"
                            value={formData.current_stock}
                            onChange={(e) => handleInputChange('current_stock', parseInt(e.target.value) || 0)}
                            placeholder="0"
                            className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="min_stock_level" className="text-dark-gray font-semibold">Min Stock Level</Label>
                          <Input
                            id="min_stock_level"
                            type="number"
                            value={formData.min_stock_level}
                            onChange={(e) => handleInputChange('min_stock_level', parseInt(e.target.value) || 0)}
                            placeholder="0"
                            className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="max_stock_level" className="text-dark-gray font-semibold">Max Stock Level</Label>
                          <Input
                            id="max_stock_level"
                            type="number"
                            value={formData.max_stock_level}
                            onChange={(e) => handleInputChange('max_stock_level', parseInt(e.target.value) || 0)}
                            placeholder="0"
                            className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                  {/* Pricing & Supplier Card */}
                  <div className="bg-gradient-to-br from-pure-white to-accent/5 p-6 rounded-xl border-2 border-accent/10 shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="bg-accent/10 p-2 rounded-lg">
                        <DollarSign className="h-5 w-5 text-accent" />
                      </div>
                      <h3 className="text-lg font-bold text-accent">Pricing & Supplier</h3>
                    </div>
                    <div className="space-y-4">
                      <div className="grid gap-2">
                        <Label htmlFor="unit_price" className="text-dark-gray font-semibold">Unit Price *</Label>
                        <Input
                          id="unit_price"
                          type="number"
                          step="0.01"
                          value={formData.unit_price}
                          onChange={(e) => handleInputChange('unit_price', parseFloat(e.target.value) || 0)}
                          required
                          placeholder="0.00"
                          className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="supplier" className="text-dark-gray font-semibold">Supplier</Label>
                        <Input
                          id="supplier"
                          value={formData.supplier}
                          onChange={(e) => handleInputChange('supplier', e.target.value)}
                          placeholder="Enter supplier name"
                          className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                        />
                      </div>
                    </div>
                  </div>
                  {/* Additional Details Card - Full Width */}
                  <div className="lg:col-span-2 bg-gradient-to-br from-pure-white to-medium-gray/5 p-6 rounded-xl border-2 border-medium-gray/10 shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="bg-medium-gray/10 p-2 rounded-lg">
                        <Tag className="h-5 w-5 text-medium-gray" />
                      </div>
                      <h3 className="text-lg font-bold text-medium-gray">Additional Details</h3>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="grid gap-2">
                        <Label htmlFor="expiry_date" className="text-dark-gray font-semibold">Expiry Date</Label>
                        <Input
                          id="expiry_date"
                          type="date"
                          value={formData.expiry_date}
                          onChange={(e) => handleInputChange('expiry_date', e.target.value)}
                          className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="barcode" className="text-dark-gray font-semibold">Barcode</Label>
                        <Input
                          id="barcode"
                          value={formData.barcode}
                          onChange={(e) => handleInputChange('barcode', e.target.value)}
                          placeholder="Enter barcode or SKU"
                          className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Panel Footer */}
              <div className="bg-gradient-to-r from-primary/10 to-accent/10 p-6 border-t-2 border-primary/20 shadow-lg">
                <div className="flex flex-col sm:flex-row gap-3 sm:justify-end">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setIsDialogOpen(false)} 
                    className="border-2 border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30 w-full sm:w-auto"
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold w-full sm:w-auto shadow-lg hover:shadow-xl transition-all duration-200"
                  >
                    {editingItem ? "Update Item" : "Create Item"}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transaction Modal */}
      {isTransactionDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setIsTransactionDialogOpen(false)}
          />
          
          {/* Modal Content */}
          <div className="relative bg-white rounded-lg shadow-2xl max-w-md w-full mx-4">
            <form onSubmit={handleTransaction}>
              {/* Modal Header */}
              <div className="bg-gradient-to-r from-accent/15 to-cream/15 p-6 border-b-2 border-accent/20 rounded-t-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-accent">Stock Transaction</h2>
                    <p className="text-dark-gray font-medium mt-1">
                      Record stock movement for {selectedItem?.name}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsTransactionDialogOpen(false)}
                    className="h-8 w-8 p-0 hover:bg-accent/10 text-accent hover:text-accent/80"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label>Transaction Type *</Label>
                <Select value={transactionData.transaction_type} onValueChange={(value) => setTransactionData({ ...transactionData, transaction_type: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select transaction type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="stock_in">Stock In</SelectItem>
                    <SelectItem value="stock_out">Stock Out</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="quantity">Quantity *</Label>
                <Input
                  id="quantity"
                  type="number"
                  value={transactionData.quantity}
                  onChange={(e) => setTransactionData({ ...transactionData, quantity: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="unit_price">Unit Price</Label>
                <Input
                  id="unit_price"
                  type="number"
                  step="0.01"
                  value={transactionData.unit_price}
                  onChange={(e) => setTransactionData({ ...transactionData, unit_price: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="reason">Reason</Label>
                <Input
                  id="reason"
                  value={transactionData.reason}
                  onChange={(e) => setTransactionData({ ...transactionData, reason: e.target.value })}
                  placeholder="e.g., Purchase, Sale, Damaged"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="reference_number">Reference Number</Label>
                <Input
                  id="reference_number"
                  value={transactionData.reference_number}
                  onChange={(e) => setTransactionData({ ...transactionData, reference_number: e.target.value })}
                  placeholder="Invoice/Receipt number"
                />
              </div>
            </div>
              {/* Modal Footer */}
              <div className="bg-gradient-to-r from-accent/10 to-cream/10 p-6 border-t-2 border-accent/20 rounded-b-lg">
                <div className="flex flex-col sm:flex-row gap-3 sm:justify-end">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setIsTransactionDialogOpen(false)} 
                    className="border-2 border-accent/20 text-accent hover:bg-accent/10 hover:border-accent/30 w-full sm:w-auto"
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    className="bg-accent hover:bg-accent/90 text-accent-foreground font-semibold w-full sm:w-auto shadow-lg hover:shadow-xl transition-all duration-200"
                  >
                    Record Transaction
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inventory Receipt Dialog */}
      <InventoryReceiptDialog
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        transaction={selectedTransaction}
      />

      {/* Shopping Cart Sidebar */}
      <div className={`fixed inset-y-0 right-0 w-96 bg-white shadow-2xl transform transition-transform duration-300 ease-in-out z-50 flex flex-col ${isCartOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        {/* Cart Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-cyan-50 flex-shrink-0">
          <div className="flex items-center gap-3">
            <ShoppingCart className="h-6 w-6 text-blue-600" />
            <div>
              <h2 className="text-lg font-bold text-gray-900">Shopping Cart</h2>
              <p className="text-sm text-gray-600">
                {cart.itemCount} items • {formatCurrency(cart.total)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {cart.items.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearCart}
                className="h-8 px-2 text-red-600 hover:text-red-700 hover:bg-red-50 text-xs"
              >
                Clear All
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsCartOpen(false)}
              className="h-8 w-8 p-0 hover:bg-blue-100"
            >
              <X className="h-5 w-5 text-gray-600" />
            </Button>
          </div>
        </div>

        {/* Cart Content */}
        <div className="flex-1 flex flex-col min-h-0">
          {cart.items.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="text-center space-y-4">
                <div className="relative">
                  <ShoppingCart className="h-20 w-20 text-gray-300 mx-auto" />
                  <div className="absolute -top-2 -right-2 w-6 h-6 bg-gray-200 rounded-full flex items-center justify-center">
                    <span className="text-xs text-gray-500">0</span>
                  </div>
                </div>
                <div>
                  <p className="text-gray-500 text-lg font-medium">Your cart is empty</p>
                  <p className="text-gray-400 text-sm">Add some products to get started</p>
                </div>
                <Button
                  variant="outline"
                  onClick={() => setIsCartOpen(false)}
                  className="border-blue-200 text-blue-700 hover:bg-blue-50"
                >
                  Start Shopping
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* Cart Items */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0 scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100">
                {cart.items.length > 5 && (
                  <div className="text-xs text-gray-500 text-center py-2 bg-blue-50 rounded-lg mb-2">
                    Scroll to see all {cart.items.length} items
                  </div>
                )}
                {cart.items.map((item, index) => (
                  <div 
                    key={item.id} 
                    className="bg-white border border-gray-200 rounded-lg p-3 hover:shadow-md transition-all duration-200 flex-shrink-0"
                    style={{
                      animationDelay: `${index * 50}ms`,
                      animation: 'slideInFromRight 0.3s ease-out forwards'
                    }}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-gray-900 text-sm leading-tight truncate">{item.name}</h3>
                        {item.supplier && (
                          <p className="text-xs text-gray-500 mt-1 flex items-center gap-1 truncate">
                            <Tag className="h-3 w-3 flex-shrink-0" />
                            <span className="truncate">{item.supplier}</span>
                          </p>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeFromCart(item.id)}
                        className="h-6 w-6 p-0 text-red-500 hover:text-red-700 hover:bg-red-50 -mt-1 -mr-1 flex-shrink-0"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-base font-bold text-blue-600">{formatCurrency(item.unit_price)}</span>
                        <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded flex-shrink-0">
                          Stock: {item.current_stock}
                        </span>
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateCartItemQuantity(item.id, item.quantity - 1)}
                            className="h-6 w-6 p-0 border-gray-300 hover:border-blue-400 hover:bg-blue-50"
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-8 text-center font-medium text-gray-900 text-sm">{item.quantity}</span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateCartItemQuantity(item.id, item.quantity + 1)}
                            className="h-6 w-6 p-0 border-gray-300 hover:border-blue-400 hover:bg-blue-50 disabled:opacity-50"
                            disabled={item.quantity >= item.current_stock}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                        <span className="font-semibold text-gray-900 text-sm">{formatCurrency(item.unit_price * item.quantity)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Cart Footer */}
              <div className="border-t border-gray-200 p-4 bg-gray-50 space-y-3 flex-shrink-0">
                {/* Subtotal and Total */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm text-gray-600">
                    <span>Subtotal ({cart.itemCount} items):</span>
                    <span>{formatCurrency(cart.total)}</span>
                  </div>
                  <div className="flex justify-between items-center text-lg font-bold border-t pt-2">
                    <span className="text-gray-900">Total:</span>
                    <span className="text-blue-600 text-xl">{formatCurrency(cart.total)}</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-3">
                  <Button
                    onClick={() => {
                      setIsCartOpen(false);
                      setIsCheckoutOpen(true);
                    }}
                    className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-[1.02]"
                  >
                    <CreditCard className="mr-2 h-4 w-4" />
                    Proceed to Checkout
                  </Button>
                </div>

                {/* Quick Actions */}
                <div className="pt-2 border-t border-gray-200">
                  <p className="text-xs text-gray-500 text-center">
                    Continue shopping to add more items
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Cart Overlay */}
      {isCartOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 transition-opacity duration-300"
          onClick={() => setIsCartOpen(false)}
        />
      )}

      {/* Checkout Sheet */}
      <Sheet open={isCheckoutOpen} onOpenChange={setIsCheckoutOpen}>
        <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto">
          <SheetHeader className="space-y-3 pb-6 border-b border-border">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <CreditCard className="h-5 w-5 text-primary" />
              </div>
              <div>
                <SheetTitle className="text-xl font-bold">
                  Checkout
                </SheetTitle>
                <SheetDescription className="text-base">
                  Complete your sale by providing customer information
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <div className="space-y-6 py-6">
            {/* Customer Information Card */}
            <Card className="border-2 border-primary/10 shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  Customer Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="customerName" className="text-sm font-medium">
                    Customer Name *
                  </Label>
                  <Input
                    id="customerName"
                    value={checkoutData.customerName}
                    onChange={(e) => setCheckoutData({ ...checkoutData, customerName: e.target.value })}
                    placeholder="Enter customer name"
                    required
                    className="h-11"
                  />
                </div>
                
                <div className="grid gap-2">
                  <Label htmlFor="customerPhone" className="text-sm font-medium">
                    Phone Number
                  </Label>
                  <Input
                    id="customerPhone"
                    value={checkoutData.customerPhone}
                    onChange={(e) => setCheckoutData({ ...checkoutData, customerPhone: e.target.value })}
                    placeholder="Enter phone number"
                    className="h-11"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Payment Information Card */}
            <Card className="border-2 border-accent/10 shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-accent" />
                  Payment Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="paymentMethod" className="text-sm font-medium">
                    Payment Method
                  </Label>
                  <Select 
                    value={checkoutData.paymentMethod} 
                    onValueChange={(value) => setCheckoutData({ ...checkoutData, paymentMethod: value })}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Select payment method" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">💵 Cash</SelectItem>
                      <SelectItem value="card">💳 Card</SelectItem>
                      <SelectItem value="mobile_money">📱 Mobile Money</SelectItem>
                      <SelectItem value="bank_transfer">🏦 Bank Transfer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="grid gap-2">
                  <Label htmlFor="referenceNumber" className="text-sm font-medium">
                    Reference Number
                  </Label>
                  <Input
                    id="referenceNumber"
                    value={checkoutData.referenceNumber}
                    onChange={(e) => setCheckoutData({ ...checkoutData, referenceNumber: e.target.value })}
                    placeholder="Invoice/Receipt number (optional)"
                    className="h-11"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Order Summary Card */}
            <Card className="border-2 border-medium-gray/10 shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Receipt className="h-5 w-5 text-medium-gray" />
                  Order Summary
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {cart.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{item.name}</p>
                        <p className="text-xs text-muted-foreground">Qty: {item.quantity}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-sm">{formatCurrency(item.unit_price * item.quantity)}</p>
                        <p className="text-xs text-muted-foreground">{formatCurrency(item.unit_price)} each</p>
                      </div>
                    </div>
                  ))}
                  
                  <div className="border-t pt-3">
                    <div className="flex items-center justify-between p-3 bg-primary/10 rounded-lg">
                      <span className="font-bold text-lg">Total:</span>
                      <span className="font-bold text-xl text-primary">{formatCurrency(cart.total)}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-4">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setIsCheckoutOpen(false)}
                className="flex-1 border-2 border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-gray-400 h-11"
              >
                <X className="mr-2 h-4 w-4" />
                Cancel
              </Button>
              <Button 
                onClick={handleCheckout} 
                className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold h-11 shadow-lg hover:shadow-xl transition-all duration-200"
              >
                <CreditCard className="mr-2 h-4 w-4" />
                Complete Sale
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}