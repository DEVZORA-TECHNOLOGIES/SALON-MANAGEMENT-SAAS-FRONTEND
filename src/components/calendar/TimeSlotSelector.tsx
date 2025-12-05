import React from 'react';
import { Clock } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';

interface TimeSlotSelectorProps {
  value: string;
  onChange: (time: string) => void;
  disabled?: boolean;
  label?: string;
}

// Generate time slots from 8 AM to 8 PM in 30-minute intervals
const generateTimeSlots = () => {
  const slots = [];
  for (let hour = 8; hour <= 20; hour++) {
    for (let minute = 0; minute < 60; minute += 30) {
      const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
      const displayTime = new Date(`2000-01-01T${timeString}`).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
      slots.push({ value: timeString, label: displayTime });
    }
  }
  return slots;
};

const timeSlots = generateTimeSlots();

export function TimeSlotSelector({ value, onChange, disabled = false, label = "Appointment Time" }: TimeSlotSelectorProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor="appointment-time" className="text-dark-gray font-semibold flex items-center gap-2">
        <Clock className="h-4 w-4" />
        {label}
      </Label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Select appointment time" />
        </SelectTrigger>
        <SelectContent className="max-h-[200px]">
          {timeSlots.map(slot => (
            <SelectItem key={slot.value} value={slot.value}>
              {slot.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}









