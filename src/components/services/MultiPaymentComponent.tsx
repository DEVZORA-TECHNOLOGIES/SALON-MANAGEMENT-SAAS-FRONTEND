import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, DollarSign } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

export interface PaymentMethod {
  id: string;
  method: string;
  amount: number;
}

interface MultiPaymentProps {
  payments: PaymentMethod[];
  onPaymentsChange: (payments: PaymentMethod[]) => void;
  totalServicePrice: number;
  className?: string;
}

const paymentMethods = [
  { value: 'cash', label: '💵 Cash', icon: '💵' },
  { value: 'card', label: '💳 Card', icon: '💳' },
  { value: 'mobile_money', label: '📱 Mobile Money', icon: '📱' },
  { value: 'bank_transfer', label: '🏦 Bank Transfer', icon: '🏦' },
  { value: 'other', label: '❓ Other', icon: '❓' }
];

export const MultiPaymentComponent: React.FC<MultiPaymentProps> = ({
  payments,
  onPaymentsChange,
  totalServicePrice,
  className = ""
}) => {
  const [newPayment, setNewPayment] = useState<PaymentMethod>({
    id: '',
    method: 'cash',
    amount: 0
  });

  const addPayment = () => {
    if (newPayment.method && newPayment.amount > 0) {
      const payment: PaymentMethod = {
        id: Date.now().toString(),
        method: newPayment.method,
        amount: newPayment.amount
      };
      
      onPaymentsChange([...payments, payment]);
      setNewPayment({ id: '', method: 'cash', amount: 0 });
    }
  };

  const removePayment = (id: string) => {
    onPaymentsChange(payments.filter(p => p.id !== id));
  };

  const updatePayment = (id: string, field: keyof PaymentMethod, value: string | number) => {
    onPaymentsChange(payments.map(p => 
      p.id === id ? { ...p, [field]: value } : p
    ));
  };

  const totalPaid = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const remaining = totalServicePrice - totalPaid;
  const isOverpaid = remaining < 0;

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Payment Summary */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <DollarSign className="h-5 w-5 text-blue-600" />
            <h4 className="text-lg font-bold text-blue-800">Payment Summary</h4>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600">Service Price:</span>
              <span className="font-bold ml-2">{formatCurrency(totalServicePrice)}</span>
            </div>
            <div>
              <span className="text-gray-600">Total Paid:</span>
              <span className={`font-bold ml-2 ${isOverpaid ? 'text-green-600' : 'text-blue-600'}`}>
                {formatCurrency(totalPaid)}
              </span>
            </div>
            <div>
              <span className="text-gray-600">Remaining:</span>
              <span className={`font-bold ml-2 ${remaining > 0 ? 'text-red-600' : remaining < 0 ? 'text-green-600' : 'text-gray-600'}`}>
                {formatCurrency(Math.abs(remaining))}
                {remaining < 0 && ' (Overpaid)'}
              </span>
            </div>
            <div>
              <span className="text-gray-600">Payment Count:</span>
              <span className="font-bold ml-2">{payments.length}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Existing Payments */}
      {payments.length > 0 && (
        <div className="space-y-2">
          <Label className="text-dark-gray font-semibold">Payment Methods</Label>
          {payments.map((payment) => {
            const methodInfo = paymentMethods.find(m => m.value === payment.method);
            return (
              <Card key={payment.id} className="border-gray-200">
                <CardContent className="p-3">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{methodInfo?.icon}</span>
                      <Badge variant="outline" className="text-xs">
                        {methodInfo?.label}
                      </Badge>
                    </div>
                    <div className="flex-1">
                      <Input
                        type="number"
                        step="0.01"
                        value={payment.amount}
                        onChange={(e) => updatePayment(payment.id, 'amount', parseFloat(e.target.value) || 0)}
                        placeholder="0.00"
                        className="text-right font-medium"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => removePayment(payment.id)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add New Payment */}
      <Card className="border-dashed border-2 border-gray-300">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <Select
                value={newPayment.method}
                onValueChange={(value) => setNewPayment({ ...newPayment, method: value })}
              >
                <SelectTrigger className="border-gray-300">
                  <SelectValue placeholder="Select payment method" />
                </SelectTrigger>
                <SelectContent>
                  {paymentMethods.map((method) => (
                    <SelectItem key={method.value} value={method.value}>
                      {method.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <Input
                type="number"
                step="0.01"
                value={newPayment.amount}
                onChange={(e) => setNewPayment({ ...newPayment, amount: parseFloat(e.target.value) || 0 })}
                placeholder="Amount"
                className="text-right"
              />
            </div>
            <Button
              type="button"
              onClick={addPayment}
              disabled={!newPayment.method || newPayment.amount <= 0}
              className="gap-2"
            >
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Quick Fill Options */}
      {remaining > 0 && (
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const payment: PaymentMethod = {
                id: Date.now().toString(),
                method: 'cash',
                amount: remaining
              };
              onPaymentsChange([...payments, payment]);
            }}
            className="text-xs"
          >
            Fill Remaining with Cash
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const payment: PaymentMethod = {
                id: Date.now().toString(),
                method: 'mobile_money',
                amount: remaining
              };
              onPaymentsChange([...payments, payment]);
            }}
            className="text-xs"
          >
            Fill Remaining with Mobile Money
          </Button>
        </div>
      )}
    </div>
  );
};
