import React from 'react';
import { User } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';

interface Worker {
  id: string;
  name: string;
  role: string;
}

interface StaffSelectorProps {
  value: string;
  onChange: (staffId: string) => void;
  staff: Worker[];
  disabled?: boolean;
  label?: string;
}

export function StaffSelector({ value, onChange, staff, disabled = false, label = "Assigned Staff" }: StaffSelectorProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor="assigned-staff" className="text-dark-gray font-semibold flex items-center gap-2">
        <User className="h-4 w-4" />
        {label}
      </Label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Select staff member" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">No staff assigned</SelectItem>
          {staff.map(worker => (
            <SelectItem key={worker.id} value={worker.id}>
              {worker.name} ({worker.role})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
