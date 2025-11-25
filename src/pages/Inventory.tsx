import { useState, useEffect, useCallback } from "react";
import { Plus, Search, Edit, Trash2, Package, AlertTriangle, TrendingUp, TrendingDown, Box, DollarSign, Calendar, Tag, BarChart3, Receipt, RefreshCw, ShoppingCart, X, Minus, CreditCard, Users, User, Clock, Check } from "lucide-react";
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
import type { ProcessCartCheckoutParams, ProcessCartCheckoutResult } from "@/types/supabase";
import { InventoryReceiptDialog } from "@/components/inventory/InventoryReceiptDialog";
import { SalesReceiptDialog } from "@/components/inventory/SalesReceiptDialog";
import { MultiPaymentComponent, PaymentMethod } from "@/components/services/MultiPaymentComponent";
import { formatCurrency } from "@/lib/utils";
import { inventoryItemValidation, InventoryItemFormData } from "@/utils/validation";
import { secureFormSubmit, secureInput } from "@/utils/security";
import { useIsMobile } from "@/hooks/use-mobile";
import { MobileInventoryLayout } from "@/components/mobile/MobileInventoryLayout";

const getLocalDateTimeInputValue = (value?: string) => {
  const date = value ? new Date(value) : new Date();
  const offset = date.getTimezoneOffset();
  const localDate = new Date(date.getTime() - offset * 60000);
  return localDate.toISOString().slice(0, 16);
};

const toISOStringFromLocalInput = (value: string | null | undefined) => {
  if (!value) return new Date().toISOString();
  return new Date(value).toISOString();
};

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
  transaction_date: string;
  inventory_items: {
    id: string;
    name: string;
    unit_price: number;
    supplier: string | null;
    current_stock: number;
    category_id: string | null;
  };
}

interface SalesTransaction {
  id: string;
  customer_name: string;
  customer_phone: string | null;
  payment_method: string;
  reference_number: string | null;
  total_amount: number;
  items_count: number;
  status: string;
  created_at: string;
  transaction_date?: string;
  created_by: string;
  sales_items?: SalesItem[];
  sales_payments?: SalesPayment[];
}

interface SalesPayment {
  id: string;
  sale_id: string;
  payment_method: string;
  amount: number;
  created_at: string;
  created_by: string;
}

interface SalesItem {
  id: string;
  sale_id: string;
  inventory_item_id: string;
  item_name: string;
  unit_price: number;
  quantity: number;
  total_price: number;
  created_at: string;
}

interface TransactionFormData {
  transaction_type: string;
  quantity: string;
  unit_price: string;
  reason: string;
  reference_number: string;
  item_id: string;
  transaction_date: string;
}

interface SalesTransactionFormData {
  customer_name: string;
  customer_phone: string;
  payment_method: string;
  reference_number: string;
  total_amount: string;
  transaction_date: string;
}

interface CheckoutData {
  customerName: string;
  customerPhone: string;
  paymentMethod: string;
  referenceNumber: string;
  transactionDate: string;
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

// Usage tracking interfaces
interface UsageItem {
  id: string;
  item_id: string;
  quantity_in_use: number;
  customer_name: string | null;
  service_name: string | null;
  worker_id: string | null;
  started_at: string;
  finished_at: string | null;
  notes: string | null;
  item_name: string;
  worker_name?: string;
}

export default function Inventory() {
  const isMobile = useIsMobile();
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
  const [salesTransactions, setSalesTransactions] = useState<SalesTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isTransactionDialogOpen, setIsTransactionDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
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
  const [checkoutData, setCheckoutData] = useState<CheckoutData>({
    customerName: "",
    customerPhone: "",
    paymentMethod: "cash",
    referenceNumber: "",
    transactionDate: getLocalDateTimeInputValue(),
  });

  const [useMultiplePayments, setUseMultiplePayments] = useState(false);
  const [checkoutPayments, setCheckoutPayments] = useState<PaymentMethod[]>([]);
  
  const [formData, setFormData] = useState<InventoryItemFormData>({
    name: "",
    current_stock: 0,
    min_stock_level: 0,
    max_stock_level: 0,
    unit_price: 0,
    expiry_date: "",
    supplier: "",
    barcode: "",
    category_id: "",
  });
  const [transactionData, setTransactionData] = useState<TransactionFormData>({
    transaction_type: "stock_in",
    quantity: "",
    unit_price: "",
    reason: "",
    reference_number: "",
    item_id: "",
    transaction_date: getLocalDateTimeInputValue(),
  });

  const [salesTransactionData, setSalesTransactionData] = useState<SalesTransactionFormData>({
    customer_name: "",
    customer_phone: "",
    payment_method: "cash",
    reference_number: "",
    total_amount: "",
    transaction_date: getLocalDateTimeInputValue(),
  });
  
  // Receipt dialog state
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isSalesReceiptOpen, setIsSalesReceiptOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [selectedSalesTransaction, setSelectedSalesTransaction] = useState<SalesTransaction | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [isEditTransactionDialogOpen, setIsEditTransactionDialogOpen] = useState(false);
  const [editingSalesTransaction, setEditingSalesTransaction] = useState<SalesTransaction | null>(null);
  const [isEditSalesTransactionDialogOpen, setIsEditSalesTransactionDialogOpen] = useState(false);
  const [useMultiplePaymentsEdit, setUseMultiplePaymentsEdit] = useState(false);
  const [editSalesPayments, setEditSalesPayments] = useState<PaymentMethod[]>([]);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  
  // Delete dialog state
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<InventoryItem | null>(null);
  const [deleteWithHistory, setDeleteWithHistory] = useState(false);
  const [hasTransactions, setHasTransactions] = useState(false);
  const [hasServiceUsage, setHasServiceUsage] = useState(false);
  
  // Usage tracking state
  const [usageItems, setUsageItems] = useState<UsageItem[]>([]);
  const [isUsageDialogOpen, setIsUsageDialogOpen] = useState(false);
  const [selectedUsageItem, setSelectedUsageItem] = useState<UsageItem | null>(null);
  const [usageFormData, setUsageFormData] = useState({
    item_id: "",
    quantity_in_use: 1,
    worker_id: "",
    notes: ""
  });
  
  const { user } = useAuth();
  const { toast } = useToast();

  // Filter sales transactions by customer name
  const filteredSalesTransactions = salesTransactions.filter(sale =>
    sale.customer_name.toLowerCase().includes(customerSearchQuery.toLowerCase())
  );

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

  const fetchData = useCallback(async () => {
    try {
      console.log("🔄 Fetching inventory data...");
      
      const [itemsResponse, categoriesResponse, transactionsResponse, salesResponse, usageResponse] = await Promise.all([
        supabase.from("inventory_items").select("*").order("created_at", { ascending: false }),
        supabase.from("inventory_categories").select("*").order("name"),
        supabase.from("inventory_transactions").select(`
          *,
          inventory_items(id, name, unit_price, supplier, current_stock, category_id)
        `).order("created_at", { ascending: false }).limit(50),
        (supabase as unknown as { from: (table: string) => { select: (columns: string) => { order: (column: string, options: { ascending: boolean }) => { limit: (count: number) => Promise<{ data: SalesTransaction[] | null; error: { message?: string } | null }> } } } }).from("sales_transactions").select(`
          *,
          sales_items(*)
        `).order("transaction_date", { ascending: false }).limit(100),
        (supabase as any).from("inventory_usage").select(`
          *,
          inventory_items(id, name),
          workers(id, name)
        `).is("finished_at", null).order("started_at", { ascending: false })
      ]);

      // Debug logging
      console.log("📊 Data fetch results:");
      console.log("Items:", itemsResponse.data?.length || 0, "items");
      console.log("Categories:", categoriesResponse.data?.length || 0, "categories");
      console.log("Transactions:", transactionsResponse.data?.length || 0, "transactions");
      console.log("Sales:", salesResponse.data?.length || 0, "sales");
      console.log("Usage:", usageResponse.data?.length || 0, "usage items");

      if (itemsResponse.error) {
        console.error("❌ Items error:", itemsResponse.error);
        throw itemsResponse.error;
      }
      if (categoriesResponse.error) {
        console.error("❌ Categories error:", categoriesResponse.error);
        throw categoriesResponse.error;
      }
      if (transactionsResponse.error) {
        console.error("❌ Transactions error:", transactionsResponse.error);
        throw transactionsResponse.error;
      }
      if (salesResponse.error) {
        console.error("❌ Sales error:", salesResponse.error);
        // Don't throw error for sales_payments table not existing yet
        if (salesResponse.error.message?.includes('sales_payments')) {
          console.log("⚠️ sales_payments table not found, continuing without payment data");
        } else {
          throw salesResponse.error;
        }
      }
      if (usageResponse.error) {
        console.error("❌ Usage error:", usageResponse.error);
        throw usageResponse.error;
      }

      setItems(itemsResponse.data || []);
      setCategories(categoriesResponse.data || []);
      setTransactions(transactionsResponse.data || []);
      setSalesTransactions(salesResponse.data || []);
      
      // Transform usage data to include item and worker names
      const transformedUsageItems: UsageItem[] = (usageResponse.data || []).map((item: any) => ({
        ...item,
        item_name: item.inventory_items?.name || 'Unknown Item',
        worker_name: item.workers?.name || 'Unknown Worker'
      }));
      setUsageItems(transformedUsageItems);
      
      console.log("✅ Data loaded successfully");
    } catch (error) {
      console.error("❌ Error fetching data:", error);
      toast({
        title: "Error",
        description: "Failed to load inventory data",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      console.error("❌ No user found - cannot save item");
      return;
    }

    try {
      console.log("📝 Submitting form - editingItem:", editingItem);
      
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

      console.log("📦 Item data to save:", itemData);

      if (editingItem) {
        console.log("✏️ Updating item with ID:", editingItem.id);
        const { error, data } = await supabase
          .from("inventory_items")
          .update(itemData)
          .eq("id", editingItem.id)
          .select();

        if (error) {
          console.error("❌ Error updating item:", error);
          throw error;
        }
        console.log("✅ Item updated successfully:", data);
        toast({ title: "Success", description: "Item updated successfully" });
      } else {
        console.log("➕ Creating new item");
        const { error, data } = await supabase
          .from("inventory_items")
          .insert({ ...itemData, created_by: user.id })
          .select();

        if (error) {
          console.error("❌ Error creating item:", error);
          throw error;
        }
        console.log("✅ Item created successfully:", data);
        toast({ title: "Success", description: "Item created successfully" });
      }

      setIsDialogOpen(false);
      setEditingItem(null);
      setFormData({
        name: "",
        current_stock: 0,
        min_stock_level: 0,
        max_stock_level: 0,
        unit_price: 0,
        expiry_date: "",
        supplier: "",
        barcode: "",
        category_id: "",
      });
      console.log("🔄 Refreshing data...");
      await fetchData();
      console.log("✅ Data refreshed");
    } catch (error) {
      console.error("❌ Error saving item:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to save item",
        variant: "destructive",
      });
    }
  };

  const handleTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    // If no selectedItem, we need to find the item from transactionData.item_id
    let itemToUpdate = selectedItem;
    if (!itemToUpdate && transactionData.item_id) {
      itemToUpdate = items.find(item => item.id === transactionData.item_id) || null;
    }

    if (!itemToUpdate) {
      toast({
        title: "Error",
        description: "Please select an item to add stock to",
        variant: "destructive",
      });
      return;
    }

    try {
      const quantity = parseInt(transactionData.quantity);
      const isStockIn = transactionData.transaction_type === 'stock_in';
      const isStockOut = transactionData.transaction_type === 'stock_out';
      const isAdjustment = transactionData.transaction_type === 'adjustment';
      
      let newStock = itemToUpdate.current_stock;
      if (isStockIn) {
        newStock += quantity;
      } else if (isStockOut) {
        newStock -= quantity;
      } else if (isAdjustment) {
        newStock += quantity; // Adjustments can be positive or negative
      }

      if (isStockOut && newStock < 0) {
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
          item_id: itemToUpdate.id,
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
        .eq("id", itemToUpdate.id);

      if (updateError) throw updateError;

      // Transaction completed successfully - no receipt needed
      const successMessage = transactionData.transaction_type === 'stock_in' 
        ? `Successfully added ${quantity} units of stock to ${itemToUpdate.name}`
        : transactionData.transaction_type === 'stock_out'
        ? `Successfully removed ${quantity} units of stock from ${itemToUpdate.name}`
        : `Successfully adjusted stock for ${itemToUpdate.name} by ${quantity} units`;

      toast({ title: "Success", description: successMessage });
      setIsTransactionDialogOpen(false);
      setSelectedItem(null);
      setTransactionData({
        transaction_type: "stock_in",
        quantity: "",
        unit_price: "",
        reason: "",
        reference_number: "",
        item_id: "",
        transaction_date: getLocalDateTimeInputValue(),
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

  const handleEditTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editingTransaction) return;

    try {
      const quantity = parseInt(transactionData.quantity);
      const oldQuantity = editingTransaction.quantity;
      const quantityDifference = quantity - oldQuantity;

      // Find the item to update
      const itemToUpdate = items.find(item => item.id === editingTransaction.item_id);
      if (!itemToUpdate) {
        toast({
          title: "Error",
          description: "Item not found",
          variant: "destructive",
        });
        return;
      }

      // Calculate new stock based on transaction type and quantity difference
      let newStock = itemToUpdate.current_stock;
      if (editingTransaction.transaction_type === 'stock_in') {
        newStock += quantityDifference; // Add the difference
      } else if (editingTransaction.transaction_type === 'stock_out') {
        newStock -= quantityDifference; // Subtract the difference
      } else if (editingTransaction.transaction_type === 'adjustment') {
        newStock += quantityDifference; // Add the difference (adjustments can be positive or negative)
      }

      // Check if stock would go negative
      if (newStock < 0) {
        toast({
          title: "Error",
          description: "Cannot edit transaction: would result in negative stock",
          variant: "destructive",
        });
        return;
      }

      // Update the transaction
      const { error: transactionError } = await supabase
        .from("inventory_transactions")
        .update({
          quantity: quantity,
          unit_price: transactionData.unit_price ? parseFloat(transactionData.unit_price) : null,
          total_amount: transactionData.unit_price ? parseFloat(transactionData.unit_price) * quantity : null,
          reason: transactionData.reason || null,
          reference_number: transactionData.reference_number || null,
        })
        .eq("id", editingTransaction.id);

      if (transactionError) throw transactionError;

      // Update the item's stock
      const { error: itemError } = await supabase
        .from("inventory_items")
        .update({ current_stock: newStock })
        .eq("id", itemToUpdate.id);

      if (itemError) throw itemError;

      // Update local state
      setItems(prevItems => 
        prevItems.map(item => 
          item.id === itemToUpdate.id 
            ? { ...item, current_stock: newStock }
            : item
        )
      );

      // Update transactions in local state
      setTransactions(prevTransactions =>
        prevTransactions.map(transaction =>
          transaction.id === editingTransaction.id
            ? {
                ...transaction,
                quantity: quantity,
                unit_price: transactionData.unit_price ? parseFloat(transactionData.unit_price) : null,
                total_amount: transactionData.unit_price ? parseFloat(transactionData.unit_price) * quantity : null,
                reason: transactionData.reason || null,
                reference_number: transactionData.reference_number || null,
              }
            : transaction
        )
      );

      toast({
        title: "Success",
        description: "Transaction updated successfully",
      });

      // Reset form and close dialog
      setIsEditTransactionDialogOpen(false);
      setEditingTransaction(null);
      setTransactionData({
        item_id: "",
        transaction_type: "stock_in",
        quantity: "",
        unit_price: "",
        reason: "",
        reference_number: "",
    transaction_date: getLocalDateTimeInputValue(),
      });

    } catch (error) {
      console.error("Error updating transaction:", error);
      toast({
        title: "Error",
        description: "Failed to update transaction",
        variant: "destructive",
      });
    }
  };

  const handleEditSalesTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editingSalesTransaction) return;

    // Validate payment methods if using multiple payments
    if (useMultiplePaymentsEdit) {
      if (editSalesPayments.length === 0) {
        toast({
          title: "Payment Required",
          description: "Please add at least one payment method",
          variant: "destructive",
        });
        return;
      }

      const totalPaid = editSalesPayments.reduce((sum, payment) => sum + payment.amount, 0);
      const transactionTotal = parseFloat(salesTransactionData.total_amount);
      if (Math.abs(totalPaid - transactionTotal) > 0.01) { // Allow small floating point differences
        toast({
          title: "Payment Amount Mismatch",
          description: `Total paid (${formatCurrency(totalPaid)}) must equal transaction total (${formatCurrency(transactionTotal)})`,
          variant: "destructive",
        });
        return;
      }
    }

    try {
      // Update the sales transaction
      const { error: salesError } = await supabase
        .from("sales_transactions" as any)
        .update({
          customer_name: salesTransactionData.customer_name,
          customer_phone: salesTransactionData.customer_phone || null,
          payment_method: useMultiplePaymentsEdit ? 'multiple' : salesTransactionData.payment_method,
          reference_number: salesTransactionData.reference_number || null,
          total_amount: parseFloat(salesTransactionData.total_amount),
          transaction_date: toISOStringFromLocalInput(salesTransactionData.transaction_date),
        })
        .eq("id", editingSalesTransaction.id);

      if (salesError) throw salesError;

      // If using multiple payments, update the sales_payments table
      if (useMultiplePaymentsEdit && editSalesPayments.length > 0) {
        // First, delete existing payments
        const { error: deleteError } = await supabase
          .from("sales_payments" as any)
          .delete()
          .eq("sale_id", editingSalesTransaction.id);

        if (deleteError) {
          console.error("Error deleting existing payments:", deleteError);
          // Continue anyway, don't fail the whole transaction
        }

        // Then, insert new payments
        const paymentData = editSalesPayments.map(payment => ({
          sale_id: editingSalesTransaction.id,
          payment_method: payment.method,
          amount: payment.amount,
          created_by: user?.id,
        }));

        const { error: paymentsError } = await supabase
          .from("sales_payments" as any)
          .insert(paymentData);

        if (paymentsError) {
          console.error("Error saving multiple payments:", paymentsError);
          // Don't fail the whole transaction, just log the error
        }
      }

      // Update local state
      setSalesTransactions(prevSales =>
        prevSales.map(sale =>
          sale.id === editingSalesTransaction.id
            ? {
                ...sale,
                customer_name: salesTransactionData.customer_name,
                customer_phone: salesTransactionData.customer_phone || null,
                payment_method: useMultiplePaymentsEdit ? 'multiple' : salesTransactionData.payment_method,
                reference_number: salesTransactionData.reference_number || null,
                total_amount: parseFloat(salesTransactionData.total_amount),
                transaction_date: toISOStringFromLocalInput(salesTransactionData.transaction_date),
                sales_payments: useMultiplePaymentsEdit ? editSalesPayments.map(p => ({
                  id: p.id,
                  sale_id: editingSalesTransaction.id,
                  payment_method: p.method,
                  amount: p.amount,
                  created_at: new Date().toISOString(),
                  created_by: user?.id || ''
                })) : sale.sales_payments,
              }
            : sale
        )
      );

      toast({
        title: "Success",
        description: "Sales transaction updated successfully",
      });

      // Reset form and close dialog
      setIsEditSalesTransactionDialogOpen(false);
      setEditingSalesTransaction(null);
      setSalesTransactionData({
        customer_name: "",
        customer_phone: "",
        payment_method: "cash",
        reference_number: "",
        total_amount: "",
        transaction_date: getLocalDateTimeInputValue(),
      });
      setUseMultiplePaymentsEdit(false);
      setEditSalesPayments([]);

    } catch (error) {
      console.error("Error updating sales transaction:", error);
      toast({
        title: "Error",
        description: "Failed to update sales transaction",
        variant: "destructive",
      });
    }
  };

  const openDeleteDialog = async (item: InventoryItem) => {
    console.log("🗑️ Opening delete dialog for item:", item.name, item.id);
    setItemToDelete(item);
    setDeleteWithHistory(false);
    
    try {
      // Check if there are any related transactions
      const { data: transactions, error: checkError } = await supabase
        .from("inventory_transactions")
        .select("id")
        .eq("item_id", item.id)
        .limit(1);

      if (checkError) {
        console.error("❌ Error checking transactions:", checkError);
        throw checkError;
      }
      const hasTrans = transactions && transactions.length > 0;
      console.log("📊 Item has transactions:", hasTrans);
      setHasTransactions(hasTrans);

      // Check if item is used in any services
      const { data: serviceProducts, error: serviceCheckError } = await supabase
        .from("service_products")
        .select("id")
        .eq("product_id", item.id)
        .limit(1);

      if (serviceCheckError) {
        console.error("❌ Error checking service usage:", serviceCheckError);
        throw serviceCheckError;
      }
      const hasUsage = serviceProducts && serviceProducts.length > 0;
      console.log("🔧 Item used in services:", hasUsage);
      setHasServiceUsage(hasUsage);

      setIsDeleteDialogOpen(true);
      console.log("✅ Delete dialog opened");
    } catch (error) {
      console.error("❌ Error checking item dependencies:", error);
      toast({
        title: "Error",
        description: "Failed to check item dependencies",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) {
      console.error("❌ No item to delete");
      return;
    }

    console.log("🗑️ Deleting item:", itemToDelete.name, itemToDelete.id);

    try {
      const id = itemToDelete.id;

      if (deleteWithHistory) {
        // Delete with transaction history
        // First delete all related transactions
        const { error: transactionsError } = await supabase
          .from("inventory_transactions")
          .delete()
          .eq("item_id", id);

        if (transactionsError) throw transactionsError;

        // Then delete the item
        const { error: itemError } = await supabase
          .from("inventory_items")
          .delete()
          .eq("id", id);

        if (itemError) throw itemError;

        toast({ 
          title: "Success", 
          description: "Item and transaction history deleted successfully",
          className: "bg-green-50 border-green-200 text-green-800"
        });
      } else {
        // Delete without transaction history (only if no transactions exist)
        if (hasTransactions) {
          toast({
            title: "Cannot Delete Item",
            description: "This item has transaction history. Please choose to delete with history or cancel.",
            variant: "destructive",
          });
          return;
        }

        if (hasServiceUsage) {
          toast({
            title: "Cannot Delete Item",
            description: "This item is used in services and cannot be deleted.",
            variant: "destructive",
          });
          return;
        }

        // Proceed with deletion
        const { error } = await supabase
          .from("inventory_items")
          .delete()
          .eq("id", id);

        if (error) throw error;
        
        toast({ 
          title: "Success", 
          description: "Item deleted successfully",
          className: "bg-green-50 border-green-200 text-green-800"
        });
      }

      // Close dialog and refresh data
      setIsDeleteDialogOpen(false);
      setItemToDelete(null);
      console.log("🔄 Refreshing data after delete...");
      await fetchData();
      console.log("✅ Data refreshed after delete");
    } catch (error: unknown) {
      console.error("Error deleting item:", error);
      
      let errorMessage = "Failed to delete item";
      if (error && typeof error === 'object' && 'code' in error && error.code === '23503') {
        errorMessage = "Cannot delete item: it has related records";
      } else if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
        errorMessage = error.message;
      }
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleEdit = (item: InventoryItem) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      current_stock: item.current_stock,
      min_stock_level: item.min_stock_level,
      max_stock_level: item.max_stock_level,
      unit_price: item.unit_price,
      expiry_date: item.expiry_date || "",
      supplier: item.supplier || "",
      barcode: item.barcode || "",
      category_id: item.category_id || "",
    });
    setIsDialogOpen(true);
  };

  const handleViewHistory = (item: InventoryItem) => {
    setSelectedItem(item);
    // This will be implemented when the history dialog is opened
    console.log('View history for item:', item.name);
  };

  const handleAddStock = (item: InventoryItem) => {
    setSelectedItem(item);
    setFormData({
      name: item.name,
      current_stock: item.current_stock,
      min_stock_level: item.min_stock_level,
      max_stock_level: item.max_stock_level,
      unit_price: item.unit_price,
      expiry_date: item.expiry_date || "",
      supplier: item.supplier || "",
      barcode: item.barcode || "",
      category_id: item.category_id || "",
    });
    setIsTransactionDialogOpen(true);
  };

  const handleRemoveStock = (item: InventoryItem) => {
    setSelectedItem(item);
    setFormData({
      name: item.name,
      current_stock: item.current_stock,
      min_stock_level: item.min_stock_level,
      max_stock_level: item.max_stock_level,
      unit_price: item.unit_price,
      expiry_date: item.expiry_date || "",
      supplier: item.supplier || "",
      barcode: item.barcode || "",
      category_id: item.category_id || "",
    });
    setIsTransactionDialogOpen(true);
  };

  const openDialog = (item?: InventoryItem) => {
    console.log("📝 Opening dialog for item:", item ? item.name : "new item");
    if (item) {
      console.log("✏️ Setting up edit mode for:", item);
      setEditingItem(item);
      setFormData({
        name: item.name,
        current_stock: item.current_stock,
        min_stock_level: item.min_stock_level,
        max_stock_level: item.max_stock_level,
        unit_price: item.unit_price,
        expiry_date: item.expiry_date || "",
        supplier: item.supplier || "",
        barcode: item.barcode || "",
        category_id: item.category_id || "",
      });
    } else {
      console.log("➕ Setting up new item mode");
      setEditingItem(null);
      setFormData({
        name: "",
        current_stock: 0,
        min_stock_level: 10,
        max_stock_level: 100,
        unit_price: 0,
        expiry_date: "",
        supplier: "",
        barcode: "",
        category_id: "",
      });
    }
    setIsDialogOpen(true);
    console.log("✅ Dialog opened");
  };

  const openTransactionDialog = (item: InventoryItem) => {
    setSelectedItem(item);
    setTransactionData({
      transaction_type: "stock_in",
      quantity: "",
      unit_price: item.unit_price.toString(),
      reason: "",
      reference_number: "",
      item_id: item.id,
      transaction_date: getLocalDateTimeInputValue(),
    });
    setIsTransactionDialogOpen(true);
  };

  const openReceipt = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setIsReceiptOpen(true);
  };

  const openSalesReceipt = (sale: SalesTransaction) => {
    setSelectedSalesTransaction(sale);
    setIsSalesReceiptOpen(true);
  };

  const handleDeleteSalesTransaction = async (sale: SalesTransaction) => {
    if (!confirm(`Are you sure you want to delete this sale for ${sale.customer_name}? This will also delete all related items and payments.`)) {
      return;
    }

    try {
      // First delete related sales_items
      const { error: itemsError } = await supabase
        .from("sales_items" as any)
        .delete()
        .eq("sale_id", sale.id);

      if (itemsError) {
        console.error("Error deleting sales items:", itemsError);
      }

      // Delete related sales_payments
      const { error: paymentsError } = await supabase
        .from("sales_payments" as any)
        .delete()
        .eq("sale_id", sale.id);

      if (paymentsError) {
        console.error("Error deleting sales payments:", paymentsError);
      }

      // Delete the sale transaction itself
      const { error: saleError } = await supabase
        .from("sales_transactions" as any)
        .delete()
        .eq("id", sale.id);

      if (saleError) throw saleError;

      toast({
        title: "✅ Sale Deleted",
        description: `Sale for ${sale.customer_name} has been deleted successfully.`,
        className: "bg-green-50 border-green-200 text-green-800",
      });

      // Refresh data
      fetchData();
    } catch (error) {
      console.error("Error deleting sale:", error);
      toast({
        title: "❌ Delete Failed",
        description: "Failed to delete the sale. Please try again.",
        variant: "destructive",
      });
    }
  };

  const openEditTransactionDialog = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setTransactionData({
      item_id: transaction.item_id,
      transaction_type: transaction.transaction_type,
      quantity: transaction.quantity.toString(),
      unit_price: transaction.unit_price?.toString() || "",
      reason: transaction.reason || "",
      reference_number: transaction.reference_number || "",
      transaction_date: getLocalDateTimeInputValue(transaction.transaction_date),
    });
    setIsEditTransactionDialogOpen(true);
  };

  const openEditSalesTransactionDialog = async (sale: SalesTransaction) => {
    setEditingSalesTransaction(sale);
    setSalesTransactionData({
      customer_name: sale.customer_name,
      customer_phone: sale.customer_phone || "",
      payment_method: sale.payment_method,
      reference_number: sale.reference_number || "",
      total_amount: sale.total_amount.toString(),
      transaction_date: getLocalDateTimeInputValue(sale.transaction_date || sale.created_at),
    });
    
    // Check if this sale has multiple payments
    const hasMultiplePayments = sale.payment_method === 'multiple';
    console.log('Sale payment method:', sale.payment_method, 'Has multiple payments:', hasMultiplePayments);
    console.log('Existing sales_payments:', sale.sales_payments);
    setUseMultiplePaymentsEdit(hasMultiplePayments);
    
    if (hasMultiplePayments) {
      try {
        // Fetch sales_payments data separately if not already loaded
        let paymentsData: SalesPayment[] = sale.sales_payments || [];
        
        if (paymentsData.length === 0) {
          console.log('Fetching sales_payments for sale:', sale.id);
          const { data: payments, error } = await supabase
            .from("sales_payments" as any)
            .select("*")
            .eq("sale_id", sale.id)
            .order("created_at", { ascending: true });
          
          if (error) {
            console.error("Error fetching sales_payments:", error);
            paymentsData = [];
          } else {
            paymentsData = (payments as unknown as SalesPayment[] | null) || [];
            console.log('Fetched sales_payments:', paymentsData);
          }
        }
        
        // Convert sales_payments to PaymentMethod format
        const payments: PaymentMethod[] = paymentsData.map(payment => ({
          id: payment.id,
          method: payment.payment_method,
          amount: payment.amount
        }));
        setEditSalesPayments(payments);
        console.log('Set edit sales payments:', payments);
      } catch (error) {
        console.error("Error loading payment data:", error);
        setEditSalesPayments([]);
      }
    } else {
      setEditSalesPayments([]);
    }
    
    setIsEditSalesTransactionDialogOpen(true);
  };

  // Cart persistence helper
  const saveCartToStorage = useCallback((cartData: Cart) => {
    try {
      const cartWithTimestamp = {
        ...cartData,
        lastUpdated: new Date().toISOString()
      };
      localStorage.setItem('salon-cart', JSON.stringify(cartWithTimestamp));
    } catch (error) {
      console.error('Error saving cart to localStorage:', error);
    }
  }, []);

  // Validate cart items against current inventory
  const validateCartItems = useCallback(() => {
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
  }, [items, cart.items, toast, setCart, saveCartToStorage]);

  // Main data fetching and subscription setup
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
  }, [fetchData, validateCartItems, cart.items.length]);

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

    // Validate payment methods
    if (useMultiplePayments) {
      if (checkoutPayments.length === 0) {
        toast({
          title: "Payment Required",
          description: "Please add at least one payment method",
          variant: "destructive",
        });
        return;
      }

      const totalPaid = checkoutPayments.reduce((sum, payment) => sum + payment.amount, 0);
      if (totalPaid !== cart.total) {
        toast({
          title: "Payment Amount Mismatch",
          description: `Total paid (${formatCurrency(totalPaid)}) must equal cart total (${formatCurrency(cart.total)})`,
          variant: "destructive",
        });
        return;
      }
    }

    try {
      // Prepare cart items data for the database function
      const cartItemsData = cart.items.map(item => ({
        id: item.id,
        name: item.name,
        quantity: item.quantity,
        unit_price: item.unit_price
      }));

      console.log('=== CHECKOUT DEBUG INFO ===');
      console.log('Cart items data:', cartItemsData);
      console.log('Checkout data:', checkoutData);
      console.log('Use multiple payments:', useMultiplePayments);
      console.log('Checkout payments:', checkoutPayments);
      console.log('User ID:', user?.id);
      console.log('Number of items in cart:', cart.items.length);

      // Use the proper process_cart_checkout function to create a unified transaction
      const params: ProcessCartCheckoutParams = {
        p_created_by: user?.id || '',
        p_customer_name: checkoutData.customerName,
        p_customer_phone: checkoutData.customerPhone || null,
        p_items: cartItemsData,
        p_payment_method: useMultiplePayments ? 'multiple' : (checkoutData.paymentMethod || 'cash'),
        p_reference_number: checkoutData.referenceNumber || null
      };

      console.log('RPC Parameters:', params);

      const { data, error } = await (supabase as unknown as { rpc: (fn: string, params: ProcessCartCheckoutParams) => Promise<{ data: ProcessCartCheckoutResult | null; error: unknown }> }).rpc('process_cart_checkout', params);

      console.log('=== RPC RESPONSE ===');
      console.log('RPC Response - Data:', data);
      console.log('RPC Response - Error:', error);
      console.log('Data success:', data?.success);
      console.log('Data sale_id:', data?.sale_id);
      console.log('Data total_amount:', data?.total_amount);
      console.log('Data items_count:', data?.items_count);

      if (error) {
        console.error("Database function error:", error);
        console.log("RPC function failed, this means the database function doesn't exist or has issues");
        
        toast({
          title: "Database Function Error",
          description: "The unified checkout function is not available. Please apply the database migration first.",
          variant: "destructive",
        });
        
        // Don't proceed with checkout if the function doesn't work
        return;
      }

      if (!data || !data.success) {
        throw new Error(data?.error || 'Checkout failed');
      }

      if (data.sale_id && checkoutData.transactionDate) {
        const targetTransactionDate = toISOStringFromLocalInput(checkoutData.transactionDate);
        const { error: transactionDateError } = await supabase
          .from("sales_transactions" as any)
          .update({ transaction_date: targetTransactionDate })
          .eq("id", data.sale_id);

        if (transactionDateError) {
          console.error("Error updating sale transaction date:", transactionDateError);
        } else {
          console.log("✅ Sale transaction date set to:", targetTransactionDate);
        }
      }

      // If using multiple payments, save the payment methods
      if (useMultiplePayments && checkoutPayments.length > 0 && data.sale_id) {
        try {
          const paymentData = checkoutPayments.map(payment => ({
            sale_id: data.sale_id,
            payment_method: payment.method,
            amount: payment.amount,
            created_by: user?.id,
          }));

          const { error: paymentsError } = await supabase
            .from("sales_payments" as any)
            .insert(paymentData);

          if (paymentsError) {
            console.error("Error saving multiple payments:", paymentsError);
            // Don't fail the whole transaction, just log the error
          }
        } catch (error) {
          console.error("Error saving multiple payments:", error);
          // Don't fail the whole transaction, just log the error
        }
      }

      toast({
        title: "Sale Completed",
        description: `Successfully sold ${data.items_count} items for ${formatCurrency(data.total_amount)}`,
      });

      // Clear cart and close checkout
      clearCart();
      setIsCheckoutOpen(false);
      setCheckoutData({
        customerName: "",
        customerPhone: "",
        paymentMethod: "cash",
        referenceNumber: "",
        transactionDate: getLocalDateTimeInputValue(),
      });
      setUseMultiplePayments(false);
      setCheckoutPayments([]);

      // Refresh inventory data
      fetchData();

    } catch (error) {
      console.error("Error during checkout:", error);
      toast({
        title: "Checkout Error",
        description: error.message || "Failed to complete sale. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Usage tracking functions
  const handleStartUsage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      // Check if item has enough stock
      const selectedItem = items.find(item => item.id === usageFormData.item_id);
      if (!selectedItem) {
        toast({
          title: "Error",
          description: "Selected item not found",
          variant: "destructive",
        });
        return;
      }

      if (selectedItem.current_stock < usageFormData.quantity_in_use) {
        toast({
          title: "Insufficient Stock",
          description: `Only ${selectedItem.current_stock} items available in stock`,
          variant: "destructive",
        });
        return;
      }

      // Start a transaction to update both inventory and usage
      const { data: usageData, error: usageError } = await (supabase as any)
        .from('inventory_usage')
        .insert({
          item_id: usageFormData.item_id,
          quantity_in_use: usageFormData.quantity_in_use,
          customer_name: null,
          service_name: null,
          worker_id: usageFormData.worker_id || null,
          notes: usageFormData.notes || null,
          created_by: user.id
        })
        .select()
        .single();

      if (usageError) throw usageError;

      // Update inventory stock
      const { error: stockError } = await supabase
        .from('inventory_items')
        .update({
          current_stock: selectedItem.current_stock - usageFormData.quantity_in_use,
          updated_at: new Date().toISOString()
        })
        .eq('id', usageFormData.item_id);

      if (stockError) throw stockError;

      // Create inventory transaction record
      const { error: transactionError } = await supabase
        .from('inventory_transactions')
        .insert({
          item_id: usageFormData.item_id,
          transaction_type: 'stock_out',
          quantity: usageFormData.quantity_in_use,
          unit_price: selectedItem.unit_price,
          total_amount: selectedItem.unit_price * usageFormData.quantity_in_use,
          reason: 'Moved to usage tracking',
          created_by: user.id
        });

      if (transactionError) throw transactionError;

      toast({
        title: "Item Marked as In Use",
        description: `${usageFormData.quantity_in_use} ${selectedItem.name} moved to usage tracking`,
      });

      // Reset form and close dialog
      setUsageFormData({
        item_id: "",
        quantity_in_use: 1,
        worker_id: "",
        notes: ""
      });
      setIsUsageDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error("Error starting usage:", error);
      toast({
        title: "Error",
        description: "Failed to mark item as in use",
        variant: "destructive",
      });
    }
  };

  const handleFinishUsage = async (usageId: string) => {
    if (!confirm("Mark this item as finished? It will be permanently consumed and removed from stock.")) return;

    try {
      // Get the usage item details first
      const { data: usageItem, error: fetchError } = await (supabase as any)
        .from('inventory_usage')
        .select(`
          *,
          inventory_items(id, name, current_stock, unit_price)
        `)
        .eq('id', usageId)
        .single();

      if (fetchError) throw fetchError;

      // Mark as finished
      const { error: finishError } = await (supabase as any)
        .from('inventory_usage')
        .update({ finished_at: new Date().toISOString() })
        .eq('id', usageId);

      if (finishError) throw finishError;

      // Create inventory transaction record for consumption (stock_out)
      const { error: transactionError } = await supabase
        .from('inventory_transactions')
        .insert({
          item_id: usageItem.item_id,
          transaction_type: 'stock_out',
          quantity: usageItem.quantity_in_use,
          unit_price: usageItem.inventory_items.unit_price,
          total_amount: usageItem.inventory_items.unit_price * usageItem.quantity_in_use,
          reason: 'Item consumed - usage completed',
          reference_number: 'USAGE-' + usageId,
          created_by: user?.id
        });

      if (transactionError) throw transactionError;

      toast({
        title: "Item Finished",
        description: `${usageItem.quantity_in_use} ${usageItem.inventory_items.name} has been consumed`,
      });

      fetchData();
    } catch (error) {
      console.error("Error finishing usage:", error);
      toast({
        title: "Error",
        description: "Failed to mark item as finished",
        variant: "destructive",
      });
    }
  };

  const openUsageDialog = (item?: InventoryItem) => {
    if (item) {
      setUsageFormData({
        item_id: item.id,
        quantity_in_use: 1,
        worker_id: "",
        notes: ""
      });
    } else {
      setUsageFormData({
        item_id: "",
        quantity_in_use: 1,
        worker_id: "",
        notes: ""
      });
    }
    setIsUsageDialogOpen(true);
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

  // Mobile layout
  if (isMobile) {
    // Calculate stats for mobile layout
    const totalValue = items.reduce((total, item) => total + (item.current_stock * item.unit_price), 0);
    const outOfStockItems = items.filter(item => item.current_stock === 0).length;
    return (
      <MobileInventoryLayout
        inventoryItems={items}
        filteredItems={filteredItems}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        categories={categories}
        openDialog={openDialog}
        handleEdit={handleEdit}
        openDeleteDialog={openDeleteDialog}
        handleViewHistory={handleViewHistory}
        handleAddStock={handleAddStock}
        handleRemoveStock={handleRemoveStock}
        fetchData={fetchData}
        totalItems={items.length}
        lowStockItems={items.filter(item => item.current_stock <= item.min_stock_level).length}
        totalValue={totalValue}
        outOfStockItems={outOfStockItems}
      />
    );
  }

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
            onClick={() => {
              setTransactionData({
                transaction_type: "stock_in",
                quantity: "",
                unit_price: "",
                reason: "",
                reference_number: "",
                item_id: "",
                transaction_date: getLocalDateTimeInputValue(),
              });
              setIsTransactionDialogOpen(true);
            }}
            className="border-2 border-accent/20 text-accent hover:bg-accent/10 hover:border-accent/30"
          >
            <Package className="mr-2 h-4 w-4" />
            Add Stock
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
        <TabsList className="grid w-full grid-cols-4 bg-gradient-to-r from-cream to-light-cream p-2 border-2 border-cream/50 shadow-lg rounded-lg">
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
          <TabsTrigger 
            value="usage" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xl data-[state=active]:border-2 data-[state=active]:border-primary/30 font-bold text-dark-gray hover:bg-primary/10 hover:text-primary transition-all duration-200 rounded-md border-2 border-transparent"
          >
            <Clock className="mr-2 h-5 w-5" />
            <span className="font-semibold">Usage</span>
          </TabsTrigger>
          <TabsTrigger 
            value="transaction-history" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xl data-[state=active]:border-2 data-[state=active]:border-primary/30 font-bold text-dark-gray hover:bg-primary/10 hover:text-primary transition-all duration-200 rounded-md border-2 border-transparent"
          >
            <Receipt className="mr-2 h-5 w-5" />
            <span className="font-semibold">Transaction History</span>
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
                    <span className="font-semibold text-accent">{items.filter(item => item.current_stock <= item.min_stock_level).length} Low Stock</span>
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
                      <TableRow 
                        key={item.id} 
                        className="hover:bg-primary/5 border-b border-primary/10 hover:border-b-primary/20 transition-all"
                        onClick={(e) => {
                          // Don't prevent clicks on action buttons
                          if ((e.target as HTMLElement).closest('button')) {
                            return;
                          }
                        }}
                      >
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
                            {(() => {
                              const inUseCount = usageItems
                                .filter(usage => usage.item_id === item.id)
                                .reduce((total, usage) => total + usage.quantity_in_use, 0);
                              return inUseCount > 0 ? (
                                <div className="text-xs text-primary font-medium">
                                  In Use: {inUseCount}
                                </div>
                              ) : null;
                            })()}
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
                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end space-x-2">
                            {/* Add to Cart Button */}
                            <Button
                              variant="ghost"
                              size="sm"
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                console.log("🛒 Add to cart clicked for:", item.name);
                                addToCart(item);
                              }}
                              disabled={item.current_stock <= 0}
                              className="text-primary hover:text-primary/80 hover:bg-primary/10 border border-primary/20 disabled:opacity-50 disabled:cursor-not-allowed"
                              title={item.current_stock <= 0 ? "Out of Stock" : "Add to Cart"}
                            >
                              <ShoppingCart className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                console.log("📦 Transaction dialog clicked for:", item.name);
                                setSelectedItem(item);
                                setIsTransactionDialogOpen(true);
                              }}
                              className="text-accent hover:text-accent/80 hover:bg-accent/10 border border-accent/20"
                            >
                              <Package className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                console.log("⏰ Usage dialog clicked for:", item.name);
                                openUsageDialog(item);
                              }}
                              disabled={item.current_stock <= 0}
                              className="text-primary hover:text-primary/80 hover:bg-primary/10 border border-primary/20 disabled:opacity-50 disabled:cursor-not-allowed"
                              title={item.current_stock <= 0 ? "Out of Stock" : "Mark as In Use"}
                            >
                              <Clock className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                console.log("✏️ Edit button clicked for item:", item.name, item.id);
                                openDialog(item);
                              }}
                              className="text-medium-gray hover:text-medium-gray/80 hover:bg-medium-gray/10 border border-medium-gray/20"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                console.log("🗑️ Delete button clicked for item:", item.name, item.id);
                                openDeleteDialog(item);
                              }}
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
                        {(() => {
                          const inUseCount = usageItems
                            .filter(usage => usage.item_id === item.id)
                            .reduce((total, usage) => total + usage.quantity_in_use, 0);
                          return inUseCount > 0 ? (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-primary">In Use:</span>
                              <span className="font-medium text-primary">{inUseCount}</span>
                            </div>
                          ) : null;
                        })()}
                        {item.expiry_date && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-medium-gray">Expires:</span>
                            <span className="font-medium text-dark-gray">{new Date(item.expiry_date).toLocaleDateString()}</span>
                          </div>
                        )}
                      </div>
                      
                      {/* Action Buttons */}
                      <div className="space-y-2">
                      <Button
                        onClick={() => addToCart(item)}
                        disabled={item.current_stock <= 0}
                        size="sm"
                        className="w-full bg-primary hover:bg-primary/90 disabled:bg-light-gray disabled:cursor-not-allowed text-primary-foreground text-xs font-medium py-2 h-8"
                      >
                        <ShoppingCart className="mr-1 h-3 w-3" />
                        {item.current_stock <= 0 ? 'Out of Stock' : 'Add to Cart'}
                      </Button>
                        <Button
                          onClick={() => openUsageDialog(item)}
                          disabled={item.current_stock <= 0}
                          size="sm"
                          variant="outline"
                          className="w-full border-primary/20 text-primary hover:bg-primary/10 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-medium py-2 h-8"
                        >
                          <Clock className="mr-1 h-3 w-3" />
                          Mark as In Use
                        </Button>
                      </div>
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
                <Receipt className="h-6 w-6" />
                Sales Transactions
              </CardTitle>
              <CardDescription className="text-dark-gray font-semibold text-base">
                View all sales transactions and customer purchases
              </CardDescription>
              <div className="flex items-center gap-4 mt-4">
                <div className="bg-medium-gray/15 px-4 py-2 rounded-lg border-2 border-medium-gray/25">
                  <span className="font-bold text-medium-gray">Total Sales: {salesTransactions.length}</span>
                </div>
                <div className="bg-accent/15 px-4 py-2 rounded-lg border-2 border-accent/25">
                  <span className="font-bold text-accent">Total Revenue: {formatCurrency(salesTransactions.reduce((sum, t) => sum + t.total_amount, 0))}</span>
                </div>
                <div className="bg-primary/15 px-4 py-2 rounded-lg border-2 border-primary/25">
                  <span className="font-bold text-primary">Items Sold: {salesTransactions.reduce((sum, t) => sum + t.items_count, 0)}</span>
                </div>
              </div>
              
              {/* Customer Search */}
              <div className="mt-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-medium-gray" />
                  <Input
                    placeholder="Search by customer name..."
                    value={customerSearchQuery}
                    onChange={(e) => setCustomerSearchQuery(e.target.value)}
                    className="pl-10 border-2 border-medium-gray/30 focus:border-primary/50 bg-white/80"
                  />
                </div>
                {customerSearchQuery && (
                  <div className="mt-2 text-sm text-medium-gray">
                    Showing {filteredSalesTransactions.length} of {salesTransactions.length} transactions
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-6">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-medium-gray"></div>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredSalesTransactions.map((sale) => (
                    <div key={sale.id} className="bg-white border-2 border-medium-gray/20 rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 overflow-hidden">
                      {/* Sale Header */}
                      <div className="bg-gradient-to-r from-primary/15 to-accent/15 p-5 border-b-2 border-primary/20 shadow-sm">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="bg-primary/25 p-3 rounded-xl shadow-sm">
                              <Receipt className="h-6 w-6 text-primary" />
                          </div>
                            <div className="space-y-1">
                              <div className="flex items-center gap-3">
                                <h3 className="font-bold text-lg text-dark-gray">Sale #{sale.id.slice(-8).toUpperCase()}</h3>
                                <div className="bg-primary/20 text-primary px-2 py-1 rounded-full text-xs font-semibold">
                                  {sale.status}
                            </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <User className="h-4 w-4 text-primary" />
                                <span className="text-sm font-medium text-medium-gray">Customer:</span>
                                <span className="text-lg font-bold text-primary bg-primary/10 px-3 py-1 rounded-lg border border-primary/20">
                                  {sale.customer_name}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-3xl font-bold text-primary mb-1">{formatCurrency(sale.total_amount)}</div>
                            <div className="text-sm text-medium-gray font-medium">{sale.items_count} items</div>
                          </div>
                        </div>
                      </div>

                      {/* Sale Details */}
                      <div className="p-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-medium-gray" />
                            <span className="text-sm font-medium text-dark-gray">
                              {formatDate(sale.transaction_date || sale.created_at)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <CreditCard className="h-4 w-4 text-medium-gray" />
                            <span className="text-sm font-medium text-dark-gray capitalize">{sale.payment_method.replace('_', ' ')}</span>
                          </div>
                          {sale.customer_phone && (
                            <div className="flex items-center gap-2">
                              <Users className="h-4 w-4 text-medium-gray" />
                              <span className="text-sm font-medium text-dark-gray">{sale.customer_phone}</span>
                            </div>
                          )}
                            </div>

                        {/* Sale Items */}
                        <div className="bg-medium-gray/5 rounded-lg p-3">
                          <h4 className="font-semibold text-dark-gray mb-3 flex items-center gap-2">
                            <Package className="h-4 w-4" />
                            Items Purchased ({sale.sales_items?.length || 0})
                          </h4>
                          
                          {sale.sales_items && sale.sales_items.length > 0 ? (
                            <div className={
                              sale.sales_items.length > 2 
                                ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3" 
                                : "space-y-2"
                            }>
                              {sale.sales_items.map((item, index) => (
                                <div 
                                  key={index} 
                                  className={`bg-white rounded-lg border border-medium-gray/20 transition-all duration-200 hover:shadow-md ${
                                    sale.sales_items && sale.sales_items.length > 2 
                                      ? "p-3" 
                                      : "flex items-center justify-between p-2"
                                  }`}
                                >
                                  {sale.sales_items && sale.sales_items.length > 2 ? (
                                    // Grid layout for 3+ items
                                    <div className="space-y-2">
                                      <div className="flex items-start justify-between">
                                        <h5 className="font-medium text-dark-gray text-sm leading-tight line-clamp-2">
                                          {item.item_name}
                                        </h5>
                                        <div className="text-right ml-2 flex-shrink-0">
                                          <div className="font-semibold text-primary text-sm">
                                            {formatCurrency(item.total_price)}
                                          </div>
                                        </div>
                                      </div>
                                      
                                      <div className="flex items-center justify-between text-xs text-medium-gray">
                                        <span className="bg-primary/10 text-primary px-2 py-1 rounded-full font-medium">
                                          Qty: {item.quantity}
                                        </span>
                                        <span className="text-medium-gray">
                                          {formatCurrency(item.unit_price)} each
                                        </span>
                                      </div>
                                      
                                      <div className="pt-1 border-t border-medium-gray/20">
                                        <div className="flex items-center justify-between text-xs">
                                          <span className="text-medium-gray">Subtotal:</span>
                                          <span className="font-semibold text-dark-gray">
                                            {formatCurrency(item.total_price)}
                                          </span>
                                        </div>
                                      </div>
                            </div>
                          ) : (
                                    // List layout for 1-2 items
                                    <>
                                      <div className="flex-1">
                                        <span className="font-medium text-dark-gray">{item.item_name}</span>
                                        <span className="text-sm text-medium-gray ml-2">x{item.quantity}</span>
                                      </div>
                                      <div className="text-right">
                                        <span className="font-semibold text-primary">{formatCurrency(item.total_price)}</span>
                                        <div className="text-xs text-medium-gray">{formatCurrency(item.unit_price)} each</div>
                                      </div>
                                    </>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-center py-4 text-medium-gray">
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary mx-auto mb-2"></div>
                              Loading items...
                            </div>
                          )}
                        </div>

                        {/* Sale Actions */}
                        <div className="flex items-center justify-between mt-4 pt-3 border-t border-medium-gray/20">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="border-primary/30 text-primary">
                              {sale.status}
                            </Badge>
                            {sale.reference_number && (
                              <Badge variant="outline" className="border-accent/30 text-accent">
                                Ref: {sale.reference_number}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditSalesTransactionDialog(sale)}
                              className="text-primary hover:text-primary/80 hover:bg-primary/15 border border-primary/20 hover:border-primary/30 transition-all duration-200"
                            >
                              <Edit className="h-4 w-4 mr-2" />
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openSalesReceipt(sale)}
                              className="text-accent hover:text-accent/80 hover:bg-accent/15 border border-accent/20 hover:border-accent/30 transition-all duration-200"
                            >
                              <Receipt className="h-4 w-4 mr-2" />
                              View Receipt
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteSalesTransaction(sale)}
                              className="text-destructive hover:text-destructive/80 hover:bg-destructive/15 border border-destructive/20 hover:border-destructive/30 transition-all duration-200"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {filteredSalesTransactions.length === 0 && (
                    <div className="text-center py-12 text-medium-gray">
                      <div className="flex flex-col items-center gap-4">
                        <div className="bg-medium-gray/10 p-6 rounded-full">
                          <Receipt className="h-12 w-12 text-light-gray" />
                          </div>
                        <div>
                          <p className="text-lg font-semibold">
                            {customerSearchQuery ? 'No transactions found' : 'No sales transactions found'}
                          </p>
                          <p className="text-sm">
                            {customerSearchQuery 
                              ? `No transactions found for "${customerSearchQuery}"` 
                              : 'Sales will appear here once customers make purchases'
                            }
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          onClick={() => setIsCartOpen(true)}
                          className="border-primary/30 text-primary hover:bg-primary/10"
                        >
                          <ShoppingCart className="h-4 w-4 mr-2" />
                          Start a Sale
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="usage" className="mt-6">
          <Card className="border-2 border-primary/20 shadow-xl bg-gradient-to-br from-pure-white to-primary/8">
            <CardHeader className="bg-gradient-to-r from-primary/15 to-accent/15 border-b-2 border-primary/30 shadow-md">
              <CardTitle className="text-primary font-bold text-2xl flex items-center gap-3">
                <Clock className="h-6 w-6" />
                Inventory Usage Tracking
              </CardTitle>
              <CardDescription className="text-dark-gray font-semibold text-base">
                Track items currently in use for customer services
              </CardDescription>
              <div className="flex items-center justify-between mt-4">
                <div className="flex items-center space-x-2 bg-primary/10 px-3 py-2 rounded-lg border-2 border-primary/20">
                  <Search className="h-5 w-5 text-primary" />
                  <Input
                    placeholder="Search usage items..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0"
                  />
                </div>
                <Button
                  onClick={() => openUsageDialog()}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Mark Item as In Use
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              {usageItems.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="h-16 w-16 text-primary/50 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-dark-gray mb-2">No Items in Use</h3>
                  <p className="text-gray-600 mb-4">
                    No inventory items are currently marked as in use.
                  </p>
                  <Button
                    onClick={() => openUsageDialog()}
                    className="bg-primary hover:bg-primary/90 text-primary-foreground"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Mark First Item as In Use
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {usageItems.map((usageItem) => (
                    <Card key={usageItem.id} className="border-2 border-primary/20 shadow-lg hover:shadow-xl transition-all duration-200">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <h3 className="font-bold text-lg text-primary">{usageItem.item_name}</h3>
                              <span className="bg-primary/20 text-primary px-2 py-1 rounded-full text-sm font-semibold">
                                Qty: {usageItem.quantity_in_use}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-gray-600">
                              {usageItem.worker_name && (
                                <div className="flex items-center gap-2">
                                  <Users className="h-4 w-4" />
                                  <span><strong>Worker:</strong> {usageItem.worker_name}</span>
                                </div>
                              )}
                              <div className="flex items-center gap-2">
                                <Calendar className="h-4 w-4" />
                                <span><strong>Started:</strong> {new Date(usageItem.started_at).toLocaleString()}</span>
                              </div>
                            </div>
                            {usageItem.notes && (
                              <div className="mt-2 p-2 bg-gray-50 rounded-lg">
                                <p className="text-sm text-gray-700"><strong>Notes:</strong> {usageItem.notes}</p>
                              </div>
                            )}
                          </div>
                          <div className="flex flex-col gap-2 ml-4">
                            <Button
                              onClick={() => handleFinishUsage(usageItem.id)}
                              variant="outline"
                              size="sm"
                              className="text-green-600 border-green-600 hover:bg-green-50"
                            >
                              <Check className="mr-2 h-4 w-4" />
                              Mark Finished
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transaction-history" className="mt-6">
          <Card className="border-2 border-primary/20 shadow-xl bg-gradient-to-br from-pure-white to-primary/8">
            <CardHeader className="bg-gradient-to-r from-primary/15 to-accent/15 border-b-2 border-primary/30 shadow-md">
              <CardTitle className="text-primary font-bold text-2xl flex items-center gap-3">
                <Receipt className="h-6 w-6" />
                Inventory Transaction History
              </CardTitle>
              <CardDescription className="text-dark-gray font-semibold text-base">
                View and edit all inventory transactions
              </CardDescription>
              <div className="flex items-center gap-4 mt-4">
                <div className="bg-primary/15 px-4 py-2 rounded-lg border-2 border-primary/25">
                  <span className="font-bold text-primary">Total Transactions: {transactions.length}</span>
                </div>
                <div className="bg-accent/15 px-4 py-2 rounded-lg border-2 border-accent/25">
                  <span className="font-bold text-accent">Stock In: {transactions.filter(t => t.transaction_type === 'stock_in').length}</span>
                </div>
                <div className="bg-medium-gray/15 px-4 py-2 rounded-lg border-2 border-medium-gray/25">
                  <span className="font-bold text-medium-gray">Stock Out: {transactions.filter(t => t.transaction_type === 'stock_out').length}</span>
                </div>
                <div className="bg-cream/15 px-4 py-2 rounded-lg border-2 border-cream/25">
                  <span className="font-bold text-cream">Adjustments: {transactions.filter(t => t.transaction_type === 'adjustment').length}</span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  <span className="ml-3 text-dark-gray font-semibold">Loading transactions...</span>
                </div>
              ) : transactions.length === 0 ? (
                <div className="text-center py-12">
                  <Receipt className="h-16 w-16 text-medium-gray mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-dark-gray mb-2">No Transactions Found</h3>
                  <p className="text-medium-gray">Start by adding stock to your inventory items.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="text-sm text-medium-gray">
                    Showing {transactions.length} transactions
                  </div>
                  <div className="space-y-3">
                    {transactions.map((transaction) => (
                      <Card key={transaction.id} className="border-2 border-primary/20 hover:border-primary/40 transition-all duration-200 hover:shadow-md">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-2">
                                <div className="flex items-center gap-2">
                                  {getTransactionTypeBadge(transaction.transaction_type)}
                                  <span className="font-semibold text-dark-gray">{transaction.inventory_items.name}</span>
                                </div>
                                <div className="text-sm text-medium-gray">
                                  {new Date(transaction.created_at).toLocaleDateString()} at {new Date(transaction.created_at).toLocaleTimeString()}
                                </div>
                              </div>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                <div>
                                  <span className="text-medium-gray">Quantity:</span>
                                  <span className="font-semibold text-dark-gray ml-2">{transaction.quantity}</span>
                                </div>
                                {transaction.unit_price && (
                                  <div>
                                    <span className="text-medium-gray">Unit Price:</span>
                                    <span className="font-semibold text-dark-gray ml-2">{formatCurrency(transaction.unit_price)}</span>
                                  </div>
                                )}
                                {transaction.total_amount && (
                                  <div>
                                    <span className="text-medium-gray">Total:</span>
                                    <span className="font-semibold text-dark-gray ml-2">{formatCurrency(transaction.total_amount)}</span>
                                  </div>
                                )}
                                {transaction.reason && (
                                  <div>
                                    <span className="text-medium-gray">Reason:</span>
                                    <span className="font-semibold text-dark-gray ml-2">{transaction.reason}</span>
                                  </div>
                                )}
                              </div>
                              {transaction.reference_number && (
                                <div className="mt-2 text-sm">
                                  <span className="text-medium-gray">Reference:</span>
                                  <span className="font-semibold text-dark-gray ml-2">{transaction.reference_number}</span>
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2 ml-4">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openEditTransactionDialog(transaction)}
                                className="text-primary hover:text-primary/80 hover:bg-primary/10 border border-primary/20"
                              >
                                <Edit className="h-4 w-4 mr-1" />
                                Edit
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openReceipt(transaction)}
                                className="text-accent hover:text-accent/80 hover:bg-accent/10 border border-accent/20"
                              >
                                <Receipt className="h-4 w-4 mr-1" />
                                Receipt
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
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

      {/* Add Stock Right Side Panel */}
      {isTransactionDialogOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setIsTransactionDialogOpen(false)}
          />
          
          {/* Right Side Panel */}
          <div className="ml-auto h-full w-full max-w-2xl bg-white shadow-2xl transform transition-transform duration-300 ease-in-out">
            <form onSubmit={handleTransaction} className="h-full flex flex-col">
              {/* Panel Header */}
              <div className="bg-gradient-to-r from-accent/15 to-primary/15 p-6 border-b-2 border-accent/20 shadow-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="bg-accent/20 p-3 rounded-xl shadow-sm">
                      <Package className="h-6 w-6 text-accent" />
                    </div>
                  <div>
                      <h2 className="text-2xl font-bold text-accent">Add Stock</h2>
                    <p className="text-dark-gray font-medium mt-1">
                        {selectedItem ? `Adding stock to: ${selectedItem.name}` : "Select an item to add stock"}
                    </p>
                    </div>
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

              {/* Panel Content */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="space-y-6">
                  {/* Item Selection */}
                  {!selectedItem && (
                    <div className="space-y-3">
                      <Label htmlFor="item-select" className="text-base font-semibold text-dark-gray flex items-center gap-2">
                        <Package className="h-4 w-4" />
                        Select Item to Add Stock
                      </Label>
                      <Select
                        value={transactionData.item_id}
                        onValueChange={(value) => setTransactionData({ ...transactionData, item_id: value })}
                      >
                        <SelectTrigger className="border-2 border-accent/20 focus:border-accent/50 h-12 text-base">
                          <SelectValue placeholder="Choose an item to add stock to" />
                  </SelectTrigger>
                  <SelectContent>
                          {items.map((item) => (
                            <SelectItem key={item.id} value={item.id}>
                              <div className="flex items-center justify-between w-full">
                                <span>{item.name}</span>
                                <span className="text-sm text-medium-gray ml-2">Stock: {item.current_stock}</span>
                              </div>
                            </SelectItem>
                          ))}
                  </SelectContent>
                </Select>
              </div>
                  )}

                  {/* Selected Item Info */}
                  {(selectedItem || (transactionData.item_id && items.find(item => item.id === transactionData.item_id))) && (
                    <div className="bg-accent/5 border border-accent/20 rounded-lg p-4">
                      <h3 className="font-semibold text-dark-gray mb-2">Selected Item</h3>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        {(() => {
                          const displayItem = selectedItem || items.find(item => item.id === transactionData.item_id);
                          return (
                            <>
                              <div>
                                <span className="text-medium-gray">Name:</span>
                                <span className="font-medium text-dark-gray ml-2">{displayItem?.name}</span>
                              </div>
                              <div>
                                <span className="text-medium-gray">Current Stock:</span>
                                <span className="font-medium text-accent ml-2">{displayItem?.current_stock}</span>
                              </div>
                              <div>
                                <span className="text-medium-gray">Unit Price:</span>
                                <span className="font-medium text-dark-gray ml-2">{formatCurrency(displayItem?.unit_price || 0)}</span>
                              </div>
                              <div>
                                <span className="text-medium-gray">Supplier:</span>
                                <span className="font-medium text-dark-gray ml-2">{displayItem?.supplier || 'N/A'}</span>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}

                  {/* Transaction Type Selection */}
                  <div className="space-y-3">
                    <Label htmlFor="transaction_type" className="text-base font-semibold text-dark-gray">
                      Transaction Type *
                    </Label>
                    <Select
                      value={transactionData.transaction_type}
                      onValueChange={(value) => setTransactionData({ ...transactionData, transaction_type: value })}
                    >
                      <SelectTrigger className="border-2 border-accent/20 focus:border-accent/50 h-12 text-base">
                        <SelectValue placeholder="Select transaction type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="stock_in">
                          <div className="flex items-center gap-2">
                            <TrendingUp className="h-4 w-4 text-green-600" />
                            <span>Stock In (Add Stock)</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="stock_out">
                          <div className="flex items-center gap-2">
                            <TrendingDown className="h-4 w-4 text-red-600" />
                            <span>Stock Out (Remove Stock)</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="adjustment">
                          <div className="flex items-center gap-2">
                            <Edit className="h-4 w-4 text-blue-600" />
                            <span>Adjustment (Correct Stock)</span>
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-sm text-medium-gray">Choose the type of inventory transaction</p>
                  </div>

                  {/* Stock Addition Form */}
                  <div className="space-y-6">
                    <h3 className="text-lg font-semibold text-dark-gray flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-accent" />
                      {transactionData.transaction_type === 'stock_in' ? 'Stock Addition Details' : 
                       transactionData.transaction_type === 'stock_out' ? 'Stock Removal Details' : 
                       'Stock Adjustment Details'}
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <Label htmlFor="quantity" className="text-base font-semibold text-dark-gray">
                          {transactionData.transaction_type === 'stock_in' ? 'Quantity to Add' : 
                           transactionData.transaction_type === 'stock_out' ? 'Quantity to Remove' : 
                           'Quantity to Adjust'} *
                        </Label>
                <Input
                  id="quantity"
                  type="number"
                  value={transactionData.quantity}
                  onChange={(e) => setTransactionData({ ...transactionData, quantity: e.target.value })}
                          className="border-2 border-accent/20 focus:border-accent/50 h-12 text-base"
                          placeholder={transactionData.transaction_type === 'stock_in' ? 'Enter quantity to add' : 
                                     transactionData.transaction_type === 'stock_out' ? 'Enter quantity to remove' : 
                                     'Enter quantity to adjust'}
                          min="1"
                  required
                />
                        <p className="text-sm text-medium-gray">
                          {transactionData.transaction_type === 'stock_in' ? 'Enter the amount of stock to add' : 
                           transactionData.transaction_type === 'stock_out' ? 'Enter the amount of stock to remove' : 
                           'Enter the amount to adjust the stock by (positive or negative)'}
                        </p>
              </div>

                      <div className="space-y-3">
                        <Label htmlFor="unit_price" className="text-base font-semibold text-dark-gray">
                          Unit Price (Optional)
                        </Label>
                <Input
                  id="unit_price"
                  type="number"
                  step="0.01"
                  value={transactionData.unit_price}
                  onChange={(e) => setTransactionData({ ...transactionData, unit_price: e.target.value })}
                          className="border-2 border-accent/20 focus:border-accent/50 h-12 text-base"
                          placeholder="Enter unit price"
                          min="0"
                />
                        <p className="text-sm text-medium-gray">Cost per unit (for tracking purposes)</p>
              </div>
                    </div>

                    <div className="space-y-3">
                      <Label htmlFor="reason" className="text-base font-semibold text-dark-gray">
                        {transactionData.transaction_type === 'stock_in' ? 'Reason for Adding Stock' : 
                         transactionData.transaction_type === 'stock_out' ? 'Reason for Removing Stock' : 
                         'Reason for Adjustment'} *
                      </Label>
                <Input
                  id="reason"
                  value={transactionData.reason}
                  onChange={(e) => setTransactionData({ ...transactionData, reason: e.target.value })}
                        className="border-2 border-accent/20 focus:border-accent/50 h-12 text-base"
                        placeholder={transactionData.transaction_type === 'stock_in' ? 'e.g., New shipment received, Restock, etc.' : 
                                   transactionData.transaction_type === 'stock_out' ? 'e.g., Used in service, Damaged, Sold, etc.' : 
                                   'e.g., Stock count correction, Found discrepancy, etc.'}
                        required
                />
              </div>

                    <div className="space-y-3">
                      <Label htmlFor="reference_number" className="text-base font-semibold text-dark-gray">
                        Reference Number (Optional)
                      </Label>
                <Input
                  id="reference_number"
                  value={transactionData.reference_number}
                  onChange={(e) => setTransactionData({ ...transactionData, reference_number: e.target.value })}
                        className="border-2 border-accent/20 focus:border-accent/50 h-12 text-base"
                        placeholder="e.g., PO-12345, Invoice-789, etc."
                />
              </div>
            </div>

                  {/* Summary */}
                  {parseInt(transactionData.quantity) > 0 && (
                    <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
                      <h4 className="font-semibold text-dark-gray mb-3">
                        {transactionData.transaction_type === 'stock_in' ? 'Stock Addition Summary' : 
                         transactionData.transaction_type === 'stock_out' ? 'Stock Removal Summary' : 
                         'Stock Adjustment Summary'}
                      </h4>
                      <div className="space-y-2 text-sm">
                        {(() => {
                          const displayItem = selectedItem || items.find(item => item.id === transactionData.item_id);
                          const quantity = parseInt(transactionData.quantity || '0');
                          const isStockIn = transactionData.transaction_type === 'stock_in';
                          const isStockOut = transactionData.transaction_type === 'stock_out';
                          const isAdjustment = transactionData.transaction_type === 'adjustment';
                          
                          let newStock = displayItem?.current_stock || 0;
                          if (isStockIn) {
                            newStock += quantity;
                          } else if (isStockOut) {
                            newStock -= quantity;
                          } else if (isAdjustment) {
                            newStock += quantity; // Adjustments can be positive or negative
                          }
                          
                          return (
                            <>
                              <div className="flex justify-between">
                                <span className="text-medium-gray">Current Stock:</span>
                                <span className="font-medium">{displayItem?.current_stock || 'N/A'}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-medium-gray">
                                  {isStockIn ? 'Adding:' : isStockOut ? 'Removing:' : 'Adjusting by:'}
                                </span>
                                <span className={`font-medium ${isStockIn ? 'text-green-600' : isStockOut ? 'text-red-600' : 'text-blue-600'}`}>
                                  {isStockIn ? '+' : isStockOut ? '-' : quantity >= 0 ? '+' : ''}{transactionData.quantity}
                                </span>
                              </div>
                              <div className="flex justify-between border-t border-primary/20 pt-2">
                                <span className="font-semibold text-dark-gray">New Stock Total:</span>
                                <span className="font-bold text-primary">
                                  {newStock}
                                </span>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Panel Footer */}
              <div className="border-t border-accent/20 p-6 bg-gradient-to-r from-accent/5 to-primary/5">
                <div className="flex gap-4">
                  <Button 
                    type="submit" 
                    className="bg-accent hover:bg-accent/90 text-white flex-1 h-12 text-base font-semibold"
                  >
                    <Package className="mr-2 h-5 w-5" />
                    {transactionData.transaction_type === 'stock_in' ? 'Add Stock' : 
                     transactionData.transaction_type === 'stock_out' ? 'Remove Stock' : 
                     'Adjust Stock'}
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setIsTransactionDialogOpen(false)} 
                    className="border-2 border-accent/20 text-accent hover:bg-accent/10 hover:border-accent/30 h-12 px-8"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Transaction Dialog */}
      {isEditTransactionDialogOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setIsEditTransactionDialogOpen(false)}
          />
          
          {/* Right Side Panel */}
          <div className="ml-auto h-full w-full max-w-2xl bg-white shadow-2xl transform transition-transform duration-300 ease-in-out">
            <form onSubmit={handleEditTransaction} className="h-full flex flex-col">
              {/* Panel Header */}
              <div className="bg-gradient-to-r from-primary/15 to-accent/15 p-6 border-b-2 border-primary/20 shadow-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="bg-primary/20 p-3 rounded-xl shadow-sm">
                      <Edit className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-primary">Edit Transaction</h2>
                      <p className="text-dark-gray font-medium mt-1">
                        {editingTransaction ? `Editing transaction for: ${editingTransaction.inventory_items.name}` : "Edit transaction details"}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditTransactionDialogOpen(false)}
                    className="h-8 w-8 p-0 hover:bg-primary/10 text-primary hover:text-primary/80"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Panel Content */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="space-y-6">
                  {/* Item Selection (Read-only) */}
                  <div className="space-y-3">
                    <Label htmlFor="item_id" className="text-base font-semibold text-dark-gray">
                      Item (Cannot be changed)
                    </Label>
                    <div className="bg-gray-100 border-2 border-gray-300 rounded-lg p-3">
                      <span className="text-dark-gray font-medium">
                        {editingTransaction?.inventory_items.name}
                      </span>
                    </div>
                  </div>

                  {/* Transaction Type (Read-only) */}
                  <div className="space-y-3">
                    <Label htmlFor="transaction_type" className="text-base font-semibold text-dark-gray">
                      Transaction Type (Cannot be changed)
                    </Label>
                    <div className="bg-gray-100 border-2 border-gray-300 rounded-lg p-3">
                      <span className="text-dark-gray font-medium">
                        {editingTransaction?.transaction_type === 'stock_in' ? 'Stock In' :
                         editingTransaction?.transaction_type === 'stock_out' ? 'Stock Out' : 'Adjustment'}
                      </span>
                    </div>
                  </div>

                  {/* Quantity */}
                  <div className="space-y-3">
                    <Label htmlFor="quantity" className="text-base font-semibold text-dark-gray">
                      Quantity *
                    </Label>
                    <Input
                      id="quantity"
                      type="number"
                      min="1"
                      value={transactionData.quantity}
                      onChange={(e) => setTransactionData({ ...transactionData, quantity: e.target.value })}
                      className="border-2 border-primary/20 focus:border-primary/50 h-12 text-base"
                      placeholder="Enter quantity"
                      required
                    />
                  </div>

                  {/* Unit Price */}
                  <div className="space-y-3">
                    <Label htmlFor="unit_price" className="text-base font-semibold text-dark-gray">
                      Unit Price (Optional)
                    </Label>
                    <Input
                      id="unit_price"
                      type="number"
                      step="0.01"
                      min="0"
                      value={transactionData.unit_price}
                      onChange={(e) => setTransactionData({ ...transactionData, unit_price: e.target.value })}
                      className="border-2 border-primary/20 focus:border-primary/50 h-12 text-base"
                      placeholder="Enter unit price"
                    />
                  </div>

                  {/* Reason */}
                  <div className="space-y-3">
                    <Label htmlFor="reason" className="text-base font-semibold text-dark-gray">
                      Reason (Optional)
                    </Label>
                    <Input
                      id="reason"
                      value={transactionData.reason}
                      onChange={(e) => setTransactionData({ ...transactionData, reason: e.target.value })}
                      className="border-2 border-primary/20 focus:border-primary/50 h-12 text-base"
                      placeholder="Enter reason for this transaction"
                    />
                  </div>

                  {/* Reference Number */}
                  <div className="space-y-3">
                    <Label htmlFor="reference_number" className="text-base font-semibold text-dark-gray">
                      Reference Number (Optional)
                    </Label>
                    <Input
                      id="reference_number"
                      value={transactionData.reference_number}
                      onChange={(e) => setTransactionData({ ...transactionData, reference_number: e.target.value })}
                      className="border-2 border-primary/20 focus:border-primary/50 h-12 text-base"
                      placeholder="e.g., PO-12345, Invoice-789, etc."
                    />
                  </div>

                  {/* Summary */}
                  {parseInt(transactionData.quantity) > 0 && editingTransaction && (
                    <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
                      <h4 className="font-semibold text-dark-gray mb-3">Edit Summary</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-medium-gray">Current Stock:</span>
                          <span className="font-medium">{editingTransaction.inventory_items.current_stock}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-medium-gray">Original Quantity:</span>
                          <span className="font-medium">{editingTransaction.quantity}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-medium-gray">New Quantity:</span>
                          <span className="font-medium">{transactionData.quantity}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-medium-gray">Quantity Difference:</span>
                          <span className={`font-medium ${parseInt(transactionData.quantity) > editingTransaction.quantity ? 'text-green-600' : 'text-red-600'}`}>
                            {parseInt(transactionData.quantity) > editingTransaction.quantity ? '+' : ''}{parseInt(transactionData.quantity) - editingTransaction.quantity}
                          </span>
                        </div>
                        {transactionData.unit_price && (
                          <div className="flex justify-between">
                            <span className="text-medium-gray">Total Amount:</span>
                            <span className="font-medium">{formatCurrency(parseFloat(transactionData.unit_price) * parseInt(transactionData.quantity))}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Panel Footer */}
              <div className="border-t-2 border-primary/20 p-6 bg-gradient-to-r from-primary/5 to-accent/5 flex-shrink-0">
                <div className="flex items-center justify-end space-x-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsEditTransactionDialogOpen(false)} 
                    className="border-2 border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30 h-12 px-8"
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold h-12 px-8 shadow-lg hover:shadow-xl transition-all duration-200"
                  >
                    Update Transaction
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Sales Transaction Dialog */}
      {isEditSalesTransactionDialogOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setIsEditSalesTransactionDialogOpen(false)}
          />
          
          {/* Right Side Panel */}
          <div className="ml-auto h-full w-full max-w-2xl bg-white shadow-2xl transform transition-transform duration-300 ease-in-out">
            <form onSubmit={handleEditSalesTransaction} className="h-full flex flex-col">
              {/* Panel Header */}
              <div className="bg-gradient-to-r from-primary/15 to-accent/15 p-6 border-b-2 border-primary/20 shadow-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="bg-primary/20 p-3 rounded-xl shadow-sm">
                      <Edit className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-primary">Edit Sales Transaction</h2>
                      <p className="text-dark-gray font-medium mt-1">
                        {editingSalesTransaction ? `Editing sale #${editingSalesTransaction.id.slice(-8).toUpperCase()}` : "Edit sales transaction details"}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditSalesTransactionDialogOpen(false)}
                    className="h-8 w-8 p-0 hover:bg-primary/10 text-primary hover:text-primary/80"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Panel Content */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="space-y-6">
                  {/* Customer Name */}
                  <div className="space-y-3">
                    <Label htmlFor="customer_name" className="text-base font-semibold text-dark-gray">
                      Customer Name *
                    </Label>
                    <Input
                      id="customer_name"
                      value={salesTransactionData.customer_name}
                      onChange={(e) => setSalesTransactionData({ ...salesTransactionData, customer_name: e.target.value })}
                      className="border-2 border-primary/20 focus:border-primary/50 h-12 text-base"
                      placeholder="Enter customer name"
                      required
                    />
                  </div>

                  {/* Customer Phone */}
                  <div className="space-y-3">
                    <Label htmlFor="customer_phone" className="text-base font-semibold text-dark-gray">
                      Customer Phone (Optional)
                    </Label>
                    <Input
                      id="customer_phone"
                      value={salesTransactionData.customer_phone}
                      onChange={(e) => setSalesTransactionData({ ...salesTransactionData, customer_phone: e.target.value })}
                      className="border-2 border-primary/20 focus:border-primary/50 h-12 text-base"
                      placeholder="Enter customer phone number"
                    />
                  </div>

                  {/* Payment Mode Toggle */}
                  <div className="flex items-center gap-2 mb-4">
                    <Button
                      type="button"
                      variant={!useMultiplePaymentsEdit ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        setUseMultiplePaymentsEdit(false);
                        setEditSalesPayments([]);
                      }}
                    >
                      Single Payment
                    </Button>
                    <Button
                      type="button"
                      variant={useMultiplePaymentsEdit ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        setUseMultiplePaymentsEdit(true);
                        // If switching to multiple payments and we have a single payment, convert it
                        if (salesTransactionData.payment_method && parseFloat(salesTransactionData.total_amount) > 0) {
                          setEditSalesPayments([{
                            id: Date.now().toString(),
                            method: salesTransactionData.payment_method,
                            amount: parseFloat(salesTransactionData.total_amount)
                          }]);
                        }
                      }}
                    >
                      Multiple Payments
                    </Button>
                  </div>

                  {!useMultiplePaymentsEdit && (
                    <div className="space-y-3">
                      <Label htmlFor="payment_method" className="text-base font-semibold text-dark-gray">
                        Payment Method *
                      </Label>
                      <Select
                        value={salesTransactionData.payment_method}
                        onValueChange={(value) => setSalesTransactionData({ ...salesTransactionData, payment_method: value })}
                      >
                        <SelectTrigger className="border-2 border-primary/20 focus:border-primary/50 h-12 text-base">
                          <SelectValue placeholder="Select payment method" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cash">💵 Cash</SelectItem>
                          <SelectItem value="card">💳 Card</SelectItem>
                          <SelectItem value="mobile_money">📱 Mobile Money</SelectItem>
                          <SelectItem value="bank_transfer">🏦 Bank Transfer</SelectItem>
                          <SelectItem value="other">❓ Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {useMultiplePaymentsEdit && (
                    <MultiPaymentComponent
                      payments={editSalesPayments}
                      onPaymentsChange={setEditSalesPayments}
                      totalServicePrice={parseFloat(salesTransactionData.total_amount) || 0}
                    />
                  )}

                  {/* Total Amount */}
                  <div className="space-y-3">
                    <Label htmlFor="total_amount" className="text-base font-semibold text-dark-gray">
                      Total Amount *
                    </Label>
                    <Input
                      id="total_amount"
                      type="number"
                      step="0.01"
                      min="0"
                      value={salesTransactionData.total_amount}
                      onChange={(e) => setSalesTransactionData({ ...salesTransactionData, total_amount: e.target.value })}
                      className="border-2 border-primary/20 focus:border-primary/50 h-12 text-base"
                      placeholder="Enter total amount"
                      required
                    />
                  </div>

                  {/* Reference Number */}
                  <div className="space-y-3">
                    <Label htmlFor="reference_number" className="text-base font-semibold text-dark-gray">
                      Reference Number (Optional)
                    </Label>
                    <Input
                      id="reference_number"
                      value={salesTransactionData.reference_number}
                      onChange={(e) => setSalesTransactionData({ ...salesTransactionData, reference_number: e.target.value })}
                      className="border-2 border-primary/20 focus:border-primary/50 h-12 text-base"
                      placeholder="e.g., Invoice-123, Receipt-456, etc."
                    />
                  </div>

                  <div className="space-y-3">
                    <Label htmlFor="edit_transaction_date" className="text-base font-semibold text-dark-gray">
                      Sale Date & Time *
                    </Label>
                    <Input
                      id="edit_transaction_date"
                      type="datetime-local"
                      value={salesTransactionData.transaction_date}
                      max={getLocalDateTimeInputValue()}
                      onChange={(e) => setSalesTransactionData({ ...salesTransactionData, transaction_date: e.target.value })}
                      className="border-2 border-primary/20 focus:border-primary/50 h-12 text-base"
                      required
                    />
                    <p className="text-sm text-medium-gray">
                      Backdate or adjust this sale so reports reflect the correct day.
                    </p>
                  </div>

                  {/* Summary */}
                  {editingSalesTransaction && (
                    <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
                      <h4 className="font-semibold text-dark-gray mb-3">Edit Summary</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-medium-gray">Original Customer:</span>
                          <span className="font-medium">{editingSalesTransaction.customer_name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-medium-gray">New Customer:</span>
                          <span className="font-medium">{salesTransactionData.customer_name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-medium-gray">Original Payment:</span>
                          <span className="font-medium capitalize">{editingSalesTransaction.payment_method.replace('_', ' ')}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-medium-gray">New Payment:</span>
                          <span className="font-medium capitalize">{salesTransactionData.payment_method.replace('_', ' ')}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-medium-gray">Original Amount:</span>
                          <span className="font-medium">{formatCurrency(editingSalesTransaction.total_amount)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-medium-gray">New Amount:</span>
                          <span className="font-medium">{formatCurrency(parseFloat(salesTransactionData.total_amount) || 0)}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Panel Footer */}
              <div className="border-t-2 border-primary/20 p-6 bg-gradient-to-r from-primary/5 to-accent/5 flex-shrink-0">
                <div className="flex items-center justify-end space-x-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsEditSalesTransactionDialogOpen(false)} 
                    className="border-2 border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30 h-12 px-8"
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold h-12 px-8 shadow-lg hover:shadow-xl transition-all duration-200"
                  >
                    Update Sales Transaction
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

      {/* Sales Receipt Dialog */}
      <SalesReceiptDialog
        isOpen={isSalesReceiptOpen}
        onClose={() => setIsSalesReceiptOpen(false)}
        transaction={selectedTransaction}
        salesTransaction={selectedSalesTransaction}
      />

      {/* Delete Confirmation Dialog */}
      {isDeleteDialogOpen && itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setIsDeleteDialogOpen(false)}
          />
          
          {/* Dialog */}
          <div className="relative bg-white rounded-lg shadow-2xl max-w-md w-full mx-4 transform transition-all duration-300">
            <div className="p-6">
              {/* Header */}
              <div className="flex items-center gap-3 mb-4">
                <div className="bg-red-100 p-3 rounded-full">
                  <Trash2 className="h-6 w-6 text-red-600" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Delete Inventory Item</h2>
                  <p className="text-gray-600">This action cannot be undone</p>
                </div>
              </div>

              {/* Item Info */}
              <div className="bg-gray-50 rounded-lg p-4 mb-6">
                <h3 className="font-semibold text-gray-900 mb-2">Item Details:</h3>
                <div className="space-y-1 text-sm text-gray-600">
                  <div><span className="font-medium">Name:</span> {itemToDelete.name}</div>
                  <div><span className="font-medium">Current Stock:</span> {itemToDelete.current_stock}</div>
                  <div><span className="font-medium">Unit Price:</span> {formatCurrency(itemToDelete.unit_price)}</div>
                </div>
              </div>

              {/* Dependencies Warning */}
              {(hasTransactions || hasServiceUsage) && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5" />
                    <div>
                      <h4 className="font-semibold text-yellow-800 mb-2">Dependencies Found:</h4>
                      <ul className="text-sm text-yellow-700 space-y-1">
                        {hasTransactions && (
                          <li>• This item has transaction history</li>
                        )}
                        {hasServiceUsage && (
                          <li>• This item is used in services</li>
                        )}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* Delete Options */}
              <div className="space-y-4 mb-6">
                <div className="space-y-3">
                  <Label className="text-base font-semibold text-gray-900">Choose deletion method:</Label>
                  
                  <div className="space-y-3">
                    <div className="flex items-start gap-3 p-3 border border-gray-200 rounded-lg">
                      <input
                        type="radio"
                        id="delete-without-history"
                        name="deleteOption"
                        checked={!deleteWithHistory}
                        onChange={() => setDeleteWithHistory(false)}
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <label htmlFor="delete-without-history" className="font-medium text-gray-900 cursor-pointer">
                          Delete item only
                        </label>
                        <p className="text-sm text-gray-600 mt-1">
                          Keep transaction history intact. Only works if no transactions exist.
                        </p>
                        {hasTransactions && (
                          <p className="text-sm text-red-600 mt-1 font-medium">
                            ⚠️ Not available - item has transaction history
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 border border-gray-200 rounded-lg">
                      <input
                        type="radio"
                        id="delete-with-history"
                        name="deleteOption"
                        checked={deleteWithHistory}
                        onChange={() => setDeleteWithHistory(true)}
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <label htmlFor="delete-with-history" className="font-medium text-gray-900 cursor-pointer">
                          Delete item and transaction history
                        </label>
                        <p className="text-sm text-gray-600 mt-1">
                          Permanently removes the item and all its transaction records.
                        </p>
                        {hasTransactions && (
                          <p className="text-sm text-red-600 mt-1 font-medium">
                            ⚠️ This will delete all transaction history
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3">
                <Button
                  variant="outline"
                  onClick={() => setIsDeleteDialogOpen(false)}
                  className="border-gray-300 text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleDelete}
                  disabled={!deleteWithHistory && hasTransactions}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {deleteWithHistory ? 'Delete All' : 'Delete Item'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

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

                <div className="grid gap-2">
                  <Label htmlFor="transactionDate" className="text-sm font-medium">
                    Sale Date & Time *
                  </Label>
                  <Input
                    id="transactionDate"
                    type="datetime-local"
                    value={checkoutData.transactionDate}
                    max={getLocalDateTimeInputValue()}
                    onChange={(e) => setCheckoutData({ ...checkoutData, transactionDate: e.target.value })}
                    className="h-11"
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    Choose the actual day this sale belongs to (helpful for backdating).
                  </p>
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
                {/* Payment Mode Toggle */}
                <div className="flex items-center gap-2 mb-4">
                  <Button
                    type="button"
                    variant={!useMultiplePayments ? "default" : "outline"}
                    size="sm"
                    onClick={() => {
                      setUseMultiplePayments(false);
                      setCheckoutPayments([]);
                    }}
                  >
                    Single Payment
                  </Button>
                  <Button
                    type="button"
                    variant={useMultiplePayments ? "default" : "outline"}
                    size="sm"
                    onClick={() => {
                      setUseMultiplePayments(true);
                      // If switching to multiple payments and we have a single payment, convert it
                      if (checkoutData.paymentMethod && cart.total > 0) {
                        setCheckoutPayments([{
                          id: Date.now().toString(),
                          method: checkoutData.paymentMethod,
                          amount: cart.total
                        }]);
                      }
                    }}
                  >
                    Multiple Payments
                  </Button>
                </div>

                {!useMultiplePayments && (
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
                )}

                {useMultiplePayments && (
                  <MultiPaymentComponent
                    payments={checkoutPayments}
                    onPaymentsChange={setCheckoutPayments}
                    totalServicePrice={cart.total}
                  />
                )}
                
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

      {/* Usage Dialog */}
      {isUsageDialogOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setIsUsageDialogOpen(false)}
          />
          
          {/* Dialog Panel */}
          <div className="relative ml-auto h-full w-full max-w-md bg-white shadow-2xl border-l-2 border-primary/30">
            <div className="flex h-full flex-col">
              {/* Header */}
              <div className="flex items-center justify-between border-b-2 border-primary/20 bg-gradient-to-r from-primary/10 to-accent/10 px-6 py-4">
                <h2 className="text-xl font-bold text-primary">Mark Item as In Use</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsUsageDialogOpen(false)}
                  className="h-8 w-8 p-0 hover:bg-primary/10"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {/* Form */}
              <form onSubmit={handleStartUsage} className="flex-1 overflow-y-auto p-6">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="item_id" className="text-sm font-semibold text-dark-gray">
                      Select Item *
                    </Label>
                    <Select
                      value={usageFormData.item_id}
                      onValueChange={(value) => setUsageFormData(prev => ({ ...prev, item_id: value }))}
                    >
                      <SelectTrigger className="mt-1 border-2 border-primary/20 focus:border-primary">
                        <SelectValue placeholder="Choose an item" />
                      </SelectTrigger>
                      <SelectContent>
                        {items.map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {item.name} (Stock: {item.current_stock})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="quantity_in_use" className="text-sm font-semibold text-dark-gray">
                      Quantity in Use
                    </Label>
                    <Input
                      id="quantity_in_use"
                      type="number"
                      min="1"
                      value={usageFormData.quantity_in_use}
                      onChange={(e) => setUsageFormData(prev => ({ ...prev, quantity_in_use: parseInt(e.target.value) || 1 }))}
                      className="mt-1 border-2 border-primary/20 focus:border-primary"
                    />
                  </div>


                  <div>
                    <Label htmlFor="notes" className="text-sm font-semibold text-dark-gray">
                      Notes
                    </Label>
                    <Input
                      id="notes"
                      value={usageFormData.notes}
                      onChange={(e) => setUsageFormData(prev => ({ ...prev, notes: e.target.value }))}
                      placeholder="Add any notes (optional)"
                      className="mt-1 border-2 border-primary/20 focus:border-primary"
                    />
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex space-x-3 pt-6 border-t-2 border-primary/20 mt-6">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsUsageDialogOpen(false)}
                    className="flex-1 border-2 border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-gray-400 h-11"
                  >
                    <X className="mr-2 h-4 w-4" />
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold h-11 shadow-lg hover:shadow-xl transition-all duration-200"
                  >
                    <Clock className="mr-2 h-4 w-4" />
                    Mark as In Use
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}