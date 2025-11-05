import React, { useState, useMemo, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, User, AlertTriangle, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';

interface Appointment {
  id: string;
  customer_id: string;
  worker_id: string | null;
  service_name: string;
  service_category: string | null;
  service_price: number;
  appointment_date: string;
  appointment_time: string;
  appointment_datetime: string;
  duration_minutes: number;
  status: 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'no-show';
  notes: string | null;
  customer?: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
  };
  workers?: {
    id: string;
    name: string;
    role: string;
  };
}

interface AppointmentsCalendarProps {
  appointments: Appointment[];
  onAppointmentClick?: (appointment: Appointment) => void;
  onDateClick?: (date: Date) => void;
  targetDate?: Date | null; // New prop to navigate to a specific date
}

export function AppointmentsCalendar({ appointments, onAppointmentClick, onDateClick, targetDate }: AppointmentsCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());

  // Navigate to target date when it changes
  useEffect(() => {
    if (targetDate) {
      const newDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
      setCurrentDate(newDate);
    }
  }, [targetDate]);

  // Generate calendar days for current month
  const calendarDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - firstDay.getDay());
    
    const days = [];
    const endDate = new Date(lastDay);
    endDate.setDate(endDate.getDate() + (6 - lastDay.getDay()));
    
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      days.push(new Date(d));
    }
    
    return days;
  }, [currentDate]);

  // Group appointments by date
  const appointmentsByDate = useMemo(() => {
    const grouped: { [key: string]: Appointment[] } = {};
    
    appointments.forEach(appointment => {
      const dateKey = appointment.appointment_date;
      
      if (!grouped[dateKey]) {
        grouped[dateKey] = [];
      }
      grouped[dateKey].push(appointment);
    });
    
    return grouped;
  }, [appointments]);

  // Get appointments for a specific date
  const getAppointmentsForDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const dateKey = `${year}-${month}-${day}`;
    return appointmentsByDate[dateKey] || [];
  };

  // Navigate months
  const goToPreviousMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const goToMonth = (year: number, month: number) => {
    setCurrentDate(new Date(year, month, 1));
  };

  // Get months with appointments
  const monthsWithAppointments = useMemo(() => {
    const monthMap = new Map<string, { year: number; month: number; count: number }>();
    
    appointments.forEach(appointment => {
      const date = new Date(appointment.appointment_date);
      const year = date.getFullYear();
      const month = date.getMonth();
      const key = `${year}-${month}`;
      
      if (monthMap.has(key)) {
        const existing = monthMap.get(key)!;
        existing.count += 1;
      } else {
        monthMap.set(key, { year, month, count: 1 });
      }
    });
    
    // Convert to array and sort by year and month
    return Array.from(monthMap.values()).sort((a, b) => {
      if (a.year !== b.year) return a.year - b.year;
      return a.month - b.month;
    });
  }, [appointments]);

  // Format time
  const formatTime = (time: string) => {
    // Handle both "HH:MM:SS" and "HH:MM" formats
    const timeStr = time.split(':').slice(0, 2).join(':');
    const [hours, minutes] = timeStr.split(':').map(Number);
    const date = new Date();
    date.setHours(hours, minutes, 0);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  // Get status badge color
  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'bg-gradient-to-r from-green-50 to-green-100 text-green-800 border-green-200 shadow-sm';
      case 'scheduled':
        return 'bg-gradient-to-r from-blue-50 to-blue-100 text-blue-800 border-blue-200 shadow-sm';
      case 'completed':
        return 'bg-gradient-to-r from-purple-50 to-purple-100 text-purple-800 border-purple-200 shadow-sm';
      case 'cancelled':
        return 'bg-gradient-to-r from-gray-50 to-gray-100 text-gray-800 border-gray-200 shadow-sm';
      case 'no-show':
        return 'bg-gradient-to-r from-red-50 to-red-100 text-red-800 border-red-200 shadow-sm';
      default:
        return 'bg-gradient-to-r from-gray-50 to-gray-100 text-gray-800 border-gray-200 shadow-sm';
    }
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  return (
    <Card className="w-full shadow-xl border-0 bg-gradient-to-br from-white via-blue-50/30 to-indigo-50/50">
      <CardHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-lg">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <CardTitle className="flex items-center gap-3 text-white">
            <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
              <CalendarIcon className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold">Appointments Calendar</h2>
              <p className="text-blue-100 text-xs sm:text-sm font-normal">View and manage your appointments</p>
            </div>
          </CardTitle>
          <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={goToPreviousMonth}
              className="bg-white/10 border-white/20 text-white hover:bg-white/20 backdrop-blur-sm"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="bg-white/10 backdrop-blur-sm rounded-lg px-2 sm:px-4 py-2 flex-1 sm:min-w-[200px] text-center">
              <h3 className="text-sm sm:text-lg font-bold text-white">
                {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
              </h3>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={goToNextMonth}
              className="bg-white/10 border-white/20 text-white hover:bg-white/20 backdrop-blur-sm"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-6">
        {/* Months with Appointments Navigation */}
        {monthsWithAppointments.length > 0 && (
          <div className="mb-6 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200 p-4 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <CalendarIcon className="h-4 w-4 text-blue-600" />
              <h3 className="text-sm font-semibold text-blue-800">Months with Appointments</h3>
              <Badge variant="secondary" className="ml-auto bg-blue-100 text-blue-700 text-xs">
                {monthsWithAppointments.length} {monthsWithAppointments.length === 1 ? 'month' : 'months'}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              {monthsWithAppointments.map(({ year, month, count }) => {
                const isCurrentMonth = currentDate.getFullYear() === year && currentDate.getMonth() === month;
                const monthName = monthNames[month];
                const shortMonthName = monthName.substring(0, 3);
                
                return (
                  <Button
                    key={`${year}-${month}`}
                    variant={isCurrentMonth ? "default" : "outline"}
                    size="sm"
                    onClick={() => goToMonth(year, month)}
                    className={`
                      ${isCurrentMonth 
                        ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-md' 
                        : 'bg-white hover:bg-blue-50 text-blue-700 border-blue-200 hover:border-blue-300'
                      }
                      transition-all duration-200 flex items-center gap-1.5
                    `}
                  >
                    <span className="font-medium">{shortMonthName}</span>
                    <span className="text-xs opacity-75">{year}</span>
                    <Badge 
                      variant="secondary" 
                      className={`ml-1 text-xs ${
                        isCurrentMonth 
                          ? 'bg-blue-500 text-white' 
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {count}
                    </Badge>
                  </Button>
                );
              })}
            </div>
          </div>
        )}
        
        {/* Calendar Grid */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
          {/* Day headers */}
          <div className="grid grid-cols-7 bg-gradient-to-r from-gray-50 to-gray-100 border-b border-gray-200">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
              <div key={day} className="p-2 sm:p-4 text-center text-xs sm:text-sm font-semibold text-gray-700 border-r border-gray-200 last:border-r-0">
                <span className="hidden sm:inline">{day}</span>
                <span className="sm:hidden">{day.charAt(0)}</span>
              </div>
            ))}
          </div>
          
          {/* Calendar days */}
          <div className="grid grid-cols-7">
            {calendarDays.map((date, index) => {
              const isCurrentMonth = date.getMonth() === currentDate.getMonth();
              const isToday = date.toDateString() === new Date().toDateString();
              const dayAppointments = getAppointmentsForDate(date);
              const hasAppointments = dayAppointments.length > 0;
              
              return (
                <div
                  key={index}
                  className={`
                    ${hasAppointments ? 'min-h-[100px] sm:min-h-[120px]' : 'min-h-[50px] sm:min-h-[60px]'} 
                    p-1 sm:p-2 border-r border-b border-gray-100 cursor-pointer transition-all duration-300
                    ${!isCurrentMonth ? 'bg-gray-50/50 text-gray-400' : 'bg-white hover:bg-blue-50/50'}
                    ${isToday ? 'bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200' : ''}
                    ${index % 7 === 6 ? 'border-r-0' : ''}
                    ${index >= calendarDays.length - 7 ? 'border-b-0' : ''}
                    ${hasAppointments ? 'hover:shadow-md' : 'hover:shadow-sm'}
                  `}
                  onClick={() => onDateClick?.(date)}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`
                      text-sm font-semibold
                      ${isToday ? 'bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs' : ''}
                      ${!isCurrentMonth ? 'text-gray-400' : 'text-gray-800'}
                    `}>
                      {date.getDate()}
                    </span>
                    {hasAppointments && (
                      <Badge variant="secondary" className="text-xs bg-blue-100 text-blue-700 border-0">
                        {dayAppointments.length}
                      </Badge>
                    )}
                  </div>
                  
                  {/* Appointments for this day */}
                  {hasAppointments && (
                    <div className="space-y-1">
                      {dayAppointments.slice(0, 2).map(appointment => (
                        <div
                          key={appointment.id}
                          className={`
                            text-xs p-1 sm:p-2 rounded-lg cursor-pointer transition-all duration-200 hover:shadow-md border
                            ${getStatusBadgeColor(appointment.status)}
                          `}
                          onClick={(e) => {
                            e.stopPropagation();
                            onAppointmentClick?.(appointment);
                          }}
                        >
                          <div className="flex items-center gap-1 mb-1">
                            <Clock className="h-2 w-2 sm:h-3 sm:w-3" />
                            <span className="font-medium text-xs">{formatTime(appointment.appointment_time)}</span>
                          </div>
                          <div className="truncate font-semibold text-xs">{appointment.service_name}</div>
                          <div className="truncate text-xs opacity-75">
                            {appointment.customer?.name || 'Unknown Customer'}
                          </div>
                          <div className="flex items-center gap-1 mt-1">
                            <User className="h-2 w-2 text-gray-600" />
                            <span className={`text-xs font-medium ${
                              appointment.workers?.name 
                                ? 'text-gray-700' 
                                : 'text-gray-500 italic'
                            }`}>
                              {appointment.workers?.name || 'No worker assigned'}
                            </span>
                          </div>
                          <div className="mt-1">
                            <Badge 
                              variant="outline" 
                              className={`text-xs ${getStatusBadgeColor(appointment.status)}`}
                            >
                              {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1)}
                            </Badge>
                          </div>
                        </div>
                      ))}
                      
                      {dayAppointments.length > 2 && (
                        <div className="text-xs text-gray-500 text-center py-1 bg-gray-50 rounded-lg">
                          +{dayAppointments.length - 2} more
                        </div>
                      )}
                    </div>
                  )}
                  
                  {/* Empty state - subtle hint for empty days */}
                  {!hasAppointments && isCurrentMonth && (
                    <div className="flex items-center justify-center h-8 text-gray-300 text-xs">
                      <Plus className="h-3 w-3" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        
        {/* Professional Legend */}
        <div className="mt-6 space-y-4">
          {/* Legend */}
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Status Legend
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gradient-to-r from-blue-400 to-blue-500 rounded-full shadow-sm"></div>
                <span className="text-sm font-medium text-gray-700">Scheduled</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gradient-to-r from-green-400 to-green-500 rounded-full shadow-sm"></div>
                <span className="text-sm font-medium text-gray-700">Confirmed</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gradient-to-r from-purple-400 to-purple-500 rounded-full shadow-sm"></div>
                <span className="text-sm font-medium text-gray-700">Completed</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gradient-to-r from-gray-400 to-gray-500 rounded-full shadow-sm"></div>
                <span className="text-sm font-medium text-gray-700">Cancelled</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gradient-to-r from-red-400 to-red-500 rounded-full shadow-sm"></div>
                <span className="text-sm font-medium text-gray-700">No Show</span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

