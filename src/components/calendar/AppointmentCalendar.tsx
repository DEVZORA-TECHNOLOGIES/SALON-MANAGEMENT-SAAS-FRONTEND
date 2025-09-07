import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, User, AlertTriangle, Plus, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';

interface PeriodicService {
  id: string;
  customer_id: string;
  service_name: string;
  service_category: string;
  service_price: number;
  appointment_datetime: string;
  service_duration_minutes: number;
  status: 'active' | 'paused' | 'completed' | 'cancelled';
  customer?: {
    id: string;
    name: string;
    phone: string | null;
  };
  assigned_staff?: {
    id: string;
    name: string;
  };
  is_conflict?: boolean;
  conflict_reason?: string;
}

interface AppointmentCalendarProps {
  services: PeriodicService[];
  onServiceClick?: (service: PeriodicService) => void;
  onDateClick?: (date: Date) => void;
}

export function AppointmentCalendar({ services, onServiceClick, onDateClick }: AppointmentCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());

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

  // Group services by date
  const servicesByDate = useMemo(() => {
    const grouped: { [key: string]: PeriodicService[] } = {};
    
    services.forEach(service => {
      if (service.appointment_datetime) {
        const date = new Date(service.appointment_datetime);
        const dateKey = date.toISOString().split('T')[0];
        
        if (!grouped[dateKey]) {
          grouped[dateKey] = [];
        }
        grouped[dateKey].push(service);
      }
    });
    
    return grouped;
  }, [services]);

  // Get services for a specific date
  const getServicesForDate = (date: Date) => {
    const dateKey = date.toISOString().split('T')[0];
    return servicesByDate[dateKey] || [];
  };

  // Navigate months
  const goToPreviousMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  // Format time
  const formatTime = (datetime: string) => {
    return new Date(datetime).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  // Get status badge color with professional styling
  const getStatusBadgeColor = (status: string, isConflict?: boolean) => {
    if (isConflict) return 'bg-gradient-to-r from-red-50 to-red-100 text-red-800 border-red-200 shadow-sm';
    
    switch (status) {
      case 'active':
        return 'bg-gradient-to-r from-green-50 to-green-100 text-green-800 border-green-200 shadow-sm';
      case 'paused':
        return 'bg-gradient-to-r from-yellow-50 to-yellow-100 text-yellow-800 border-yellow-200 shadow-sm';
      case 'completed':
        return 'bg-gradient-to-r from-blue-50 to-blue-100 text-blue-800 border-blue-200 shadow-sm';
      case 'cancelled':
        return 'bg-gradient-to-r from-gray-50 to-gray-100 text-gray-800 border-gray-200 shadow-sm';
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
              <h2 className="text-lg sm:text-xl font-bold">Appointment Calendar</h2>
              <p className="text-blue-100 text-xs sm:text-sm font-normal">Manage your salon schedule</p>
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
              const dayServices = getServicesForDate(date);
              const hasAppointments = dayServices.length > 0;
              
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
                        {dayServices.length}
                      </Badge>
                    )}
                  </div>
                  
                  {/* Services for this day - only show if there are appointments */}
                  {hasAppointments && (
                    <div className="space-y-1">
                      {dayServices.slice(0, 2).map(service => (
                        <div
                          key={service.id}
                          className={`
                            text-xs p-1 sm:p-2 rounded-lg cursor-pointer transition-all duration-200 hover:shadow-md border
                            ${getStatusBadgeColor(service.status, service.is_conflict)}
                          `}
                          onClick={(e) => {
                            e.stopPropagation();
                            onServiceClick?.(service);
                          }}
                        >
                          <div className="flex items-center gap-1 mb-1">
                            <Clock className="h-2 w-2 sm:h-3 sm:w-3" />
                            <span className="font-medium text-xs">{formatTime(service.appointment_datetime)}</span>
                            {service.is_conflict && (
                              <AlertTriangle className="h-2 w-2 sm:h-3 sm:w-3 text-red-600 ml-auto" />
                            )}
                          </div>
                          <div className="truncate font-semibold text-xs">{service.service_name}</div>
                          <div className="truncate text-xs opacity-75 hidden sm:block">
                            {service.customer?.name || 'Unknown Customer'}
                          </div>
                          {service.assigned_staff && (
                            <div className="flex items-center gap-1 mt-1 hidden sm:flex">
                              <User className="h-2 w-2" />
                              <span className="text-xs opacity-75">{service.assigned_staff.name}</span>
                            </div>
                          )}
                        </div>
                      ))}
                      
                      {dayServices.length > 2 && (
                        <div className="text-xs text-gray-500 text-center py-1 bg-gray-50 rounded-lg">
                          +{dayServices.length - 2} more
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
        
        {/* Professional Legend and Quick Actions */}
        <div className="mt-6 space-y-4">
          {/* Legend */}
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <Eye className="h-4 w-4" />
              Status Legend
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gradient-to-r from-green-400 to-green-500 rounded-full shadow-sm"></div>
                <span className="text-sm font-medium text-gray-700">Active</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gradient-to-r from-yellow-400 to-yellow-500 rounded-full shadow-sm"></div>
                <span className="text-sm font-medium text-gray-700">Paused</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gradient-to-r from-blue-400 to-blue-500 rounded-full shadow-sm"></div>
                <span className="text-sm font-medium text-gray-700">Completed</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gradient-to-r from-red-400 to-red-500 rounded-full shadow-sm"></div>
                <span className="text-sm font-medium text-gray-700">Conflict</span>
              </div>
            </div>
          </div>
          
          {/* Quick Actions */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200 p-4">
            <h4 className="text-sm font-semibold text-blue-800 mb-3 flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Quick Actions
            </h4>
            <div className="flex flex-wrap gap-2">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => onDateClick?.(new Date())}
                className="bg-white border-blue-200 text-blue-700 hover:bg-blue-50"
              >
                <Plus className="h-3 w-3 mr-1" />
                Today's Appointment
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => onDateClick?.(new Date(Date.now() + 24 * 60 * 60 * 1000))}
                className="bg-white border-blue-200 text-blue-700 hover:bg-blue-50"
              >
                <Plus className="h-3 w-3 mr-1" />
                Tomorrow
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
