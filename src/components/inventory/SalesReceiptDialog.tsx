import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, Package, Calendar, DollarSign, Hash, User, CreditCard, Phone } from "lucide-react";
import lifeCareLogo from "@/assets/life-care-logo-2.png";
import { formatCurrency } from "@/lib/utils";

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
  transaction_date?: string | null;
  created_by: string;
  sales_items?: SalesItem[];
}

interface InventoryTransaction {
  id: string;
  item_id: string;
  transaction_type: string;
  quantity: number;
  unit_price: number | null;
  total_amount: number | null;
  reason: string | null;
  reference_number: string | null;
  created_at: string;
  transaction_date?: string | null;
  inventory_items: {
    id: string;
    name: string;
    unit_price: number;
    supplier: string | null;
  current_stock: number;
  category_id: string | null;
  };
}

interface SalesReceiptDialogProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: InventoryTransaction | null;
  salesTransaction?: SalesTransaction | null;
}

export function SalesReceiptDialog({ isOpen, onClose, transaction, salesTransaction }: SalesReceiptDialogProps) {
  const handlePrint = () => {
    window.print();
  };

  if (!transaction && !salesTransaction) return null;

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getTransactionTypeLabel = (type: string) => {
    switch (type) {
      case 'stock_in':
        return 'Stock In';
      case 'stock_out':
        return 'Stock Out';
      case 'adjustment':
        return 'Adjustment';
      case 'sale':
        return 'Sale';
      default:
        return type;
    }
  };

  const getTransactionTypeIcon = (type: string) => {
    switch (type) {
      case 'stock_in':
        return '📥';
      case 'stock_out':
        return '📤';
      case 'adjustment':
        return '⚖';
      case 'sale':
        return '🛒';
      default:
        return '📋';
    }
  };

  const getPaymentMethodLabel = (method: string) => {
    return method.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  // Determine if this is a sales transaction or inventory transaction
  const isSalesTransaction = salesTransaction || transaction?.transaction_type === 'sale';

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-center space-y-2">
          <img 
            src={lifeCareLogo} 
            alt="Life Care" 
            className="mx-auto h-24 w-auto object-contain"
          />
          <DialogTitle className="text-2xl font-bold text-center text-gray-800">
            {isSalesTransaction ? 'Sales Receipt' : 'Inventory Transaction Receipt'}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 print:text-black">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold text-primary tracking-wide">LIFE CARE</h2>
            <p className="text-sm text-muted-foreground font-medium">To reach your goal</p>
          </div>
          
          <div className="border-t border-b py-4 space-y-3">
            {/* Customer Information for Sales */}
            {isSalesTransaction && salesTransaction && (
              <>
                <div className="bg-primary/10 rounded-lg p-4 border border-primary/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="bg-primary/20 p-2 rounded-lg">
                        <User className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <span className="text-sm font-medium text-medium-gray">Customer</span>
                        <div className="text-xl font-bold text-primary">
                          {salesTransaction.customer_name}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-medium-gray">Sale ID</div>
                      <div className="font-mono text-sm font-semibold text-dark-gray">
                        #{salesTransaction.id.slice(-8).toUpperCase()}
                      </div>
                    </div>
                  </div>
                </div>
                
                {salesTransaction.customer_phone && (
                  <div className="flex justify-between items-center">
                    <span className="font-medium flex items-center gap-2">
                      <Phone className="h-4 w-4" />
                      Phone:
                    </span>
                    <span className="font-semibold">{salesTransaction.customer_phone}</span>
                  </div>
                )}
                
                <div className="flex justify-between items-center">
                  <span className="font-medium flex items-center gap-2">
                    <CreditCard className="h-4 w-4" />
                    Payment:
                  </span>
                  <span className="font-semibold">{getPaymentMethodLabel(salesTransaction.payment_method)}</span>
                </div>
              </>
            )}

            {/* Transaction Type */}
            <div className="flex justify-between items-center">
              <span className="font-medium flex items-center gap-2">
                {getTransactionTypeIcon(transaction?.transaction_type || 'sale')}
                Type:
              </span>
              <span className={`font-semibold ${
                transaction?.transaction_type === 'stock_in' ? 'text-green-600' : 
                transaction?.transaction_type === 'stock_out' ? 'text-red-600' : 
                transaction?.transaction_type === 'sale' ? 'text-blue-600' : 'text-blue-600'
              }`}>
                {getTransactionTypeLabel(transaction?.transaction_type || 'sale')}
              </span>
            </div>
            
            {/* Items Section */}
            {isSalesTransaction && salesTransaction?.sales_items ? (
              <div className="space-y-2">
                <div className="font-medium flex items-center gap-2">
                  <Package className="h-4 w-4" />
                  Items Sold ({salesTransaction.sales_items.length}):
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  {salesTransaction.sales_items.length > 2 ? (
                    // Grid layout for 3+ items
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {salesTransaction.sales_items.map((item, index) => (
                        <div key={index} className="bg-white rounded-lg p-3 border border-gray-200 hover:shadow-sm transition-shadow">
                          <div className="space-y-2">
                            <div className="flex items-start justify-between">
                              <h5 className="font-medium text-gray-900 text-sm leading-tight line-clamp-2">
                                {item.item_name}
                              </h5>
                              <div className="text-right ml-2 flex-shrink-0">
                                <div className="font-semibold text-primary text-sm">
                                  {formatCurrency(item.total_price)}
                                </div>
                              </div>
                            </div>
                            
                            <div className="flex items-center justify-between text-xs text-gray-600">
                              <span className="bg-primary/10 text-primary px-2 py-1 rounded-full font-medium">
                                Qty: {item.quantity}
                              </span>
                              <span className="text-gray-600">
                                {formatCurrency(item.unit_price)} each
                              </span>
                            </div>
                            
                            <div className="pt-1 border-t border-gray-200">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-gray-600">Subtotal:</span>
                                <span className="font-semibold text-gray-900">
                                  {formatCurrency(item.total_price)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    // List layout for 1-2 items
                    <div className="space-y-2">
                      {salesTransaction.sales_items.map((item, index) => (
                        <div key={index} className="flex justify-between items-center bg-white rounded p-2 border">
                          <div className="flex-1">
                            <span className="font-medium">{item.item_name}</span>
                            <div className="text-sm text-gray-600">
                              {formatCurrency(item.unit_price)} × {item.quantity}
                            </div>
                          </div>
                          <span className="font-semibold text-primary">
                            {formatCurrency(item.total_price)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Single Item for Inventory Transaction */
              <div className="flex justify-between items-center">
                <span className="font-medium flex items-center gap-2">
                  <Package className="h-4 w-4" />
                  Item:
                </span>
                <span className="font-semibold">{transaction?.inventory_items.name}</span>
              </div>
            )}
            
            {/* Quantity */}
            <div className="flex justify-between items-center">
              <span className="font-medium flex items-center gap-2">
                <Hash className="h-4 w-4" />
                {isSalesTransaction ? 'Total Items:' : 'Quantity:'}
              </span>
              <span className="font-semibold">
                {isSalesTransaction ? salesTransaction?.items_count : transaction?.quantity}
              </span>
            </div>
            
            {/* Unit Price for single items */}
            {!isSalesTransaction && transaction?.unit_price && (
              <div className="flex justify-between items-center">
                <span className="font-medium flex items-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  Unit Price:
                </span>
                <span className="font-semibold">{formatCurrency(transaction.unit_price)}</span>
              </div>
            )}
            
            {/* Total Amount */}
            <div className="flex justify-between items-center border-t pt-2">
              <span className="font-medium flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Total Amount:
              </span>
              <span className="font-semibold text-lg text-primary">
                {formatCurrency(isSalesTransaction ? salesTransaction?.total_amount || 0 : transaction?.total_amount || 0)}
              </span>
            </div>
            
            {/* Reason */}
            {transaction?.reason && (
              <div className="flex justify-between items-center">
                <span className="font-medium">Reason:</span>
                <span className="text-sm bg-gray-100 px-2 py-1 rounded">{transaction.reason}</span>
              </div>
            )}
            
            {/* Reference Number */}
            {(transaction?.reference_number || salesTransaction?.reference_number) && (
              <div className="flex justify-between items-center">
                <span className="font-medium">Reference:</span>
                <span className="font-mono text-sm">
                  {transaction?.reference_number || salesTransaction?.reference_number}
                </span>
              </div>
            )}
            
            {/* Date */}
            <div className="flex justify-between items-center">
              <span className="font-medium flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Date:
              </span>
              <span className="text-sm">
                {formatDate(
                  (isSalesTransaction
                    ? salesTransaction?.transaction_date || salesTransaction?.created_at
                    : transaction?.transaction_date || transaction?.created_at) || ''
                )}
              </span>
            </div>
          </div>
          
          {/* Supplier info for inventory transactions */}
          {!isSalesTransaction && transaction?.inventory_items.supplier && (
            <div className="text-center py-2 bg-gray-50 rounded-lg">
              <p className="text-sm text-gray-600">
                <span className="font-medium">Supplier:</span> {transaction.inventory_items.supplier}
              </p>
            </div>
          )}
          
          <div className="text-center text-xs text-gray-500 space-y-1">
            <p>Thank you for your business!</p>
            <p>This receipt serves as proof of transaction</p>
          </div>
        </div>
        
        <div className="flex justify-center pt-4 print:hidden">
          <Button onClick={handlePrint} className="bg-blue-600 hover:bg-blue-700">
            <Printer className="mr-2 h-4 w-4" />
            Print Receipt
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}