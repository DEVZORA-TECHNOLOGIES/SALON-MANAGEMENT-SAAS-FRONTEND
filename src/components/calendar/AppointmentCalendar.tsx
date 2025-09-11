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
  appointment_datetime?: string;
  service_duration_minutes?: number;
  status: 'active' | 'paused' | 'completed' | 'cancelled';
  session_dates?: string[];
  total_sessions?: number;
  completed_sessions?: number;
  next_appointment?: string;
  customer?: {
    id: string;
    name: string;
    phone: string | null;
  };
  assigned_staff?: {
    id: string;
    name: string;
  };
  workers?: {
    id: string;
    name: string;
  };
  is_conflict?: boolean;
  conflict_reason?: string;
}

interface ServiceSession {
  id: string;
  periodic_service_id: string;
  session_number: number;
  scheduled_date: string;
  status: 'pending' | 'completed' | 'missed' | 'cancelled';
  completed_at: string | null;
  notes: string | null;
  created_at: string;
  assigned_staff?: {
    id: string;
    name: string;
  };
}

interface AppointmentCalendarProps {
  services: PeriodicService[];
  sessions?: ServiceSession[];
  onServiceClick?: (service: PeriodicService) => void;
  onDateClick?: (date: Date) => void;
}

export function AppointmentCalendar({ services, sessions = [], onServiceClick, onDateClick }: AppointmentCalendarProps) {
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

  // Group services by date - now uses actual session records for accurate dates
  const servicesByDate = useMemo(() => {
    const grouped: { [key: string]: PeriodicService[] } = {};
    
    // First, handle old appointment_datetime field - fix timezone issue
    services.forEach(service => {
      if (service.appointment_datetime) {
        // Parse datetime in local timezone to avoid UTC offset
        const date = new Date(service.appointment_datetime);
        // Use local date components to avoid timezone issues
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const dateKey = `${year}-${month}-${day}`;
        
        if (!grouped[dateKey]) {
          grouped[dateKey] = [];
        }
        if (!grouped[dateKey].find(s => s.id === service.id)) {
          grouped[dateKey].push(service);
        }
      }
    });
    
    // Then, handle sessions - use actual session records for accurate dates
    sessions.forEach(session => {
      const service = services.find(s => s.id === session.periodic_service_id);
      if (service) {
        const dateKey = session.scheduled_date;
        
        if (!grouped[dateKey]) {
          grouped[dateKey] = [];
        }
        // Only add if not already added
        if (!grouped[dateKey].find(s => s.id === service.id)) {
          grouped[dateKey].push(service);
        }
      }
    });
    
    return grouped;
  }, [services, sessions]);

  // Get services for a specific date - fix timezone issue
  const getServicesForDate = (date: Date) => {
    // Use local date components to avoid timezone issues
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const dateKey = `${year}-${month}-${day}`;
    return servicesByDate[dateKey] || [];
  };

  // Get session details for a specific date and service - fix timezone issue
  const getSessionsForDateAndService = (date: Date, service: PeriodicService) => {
    // Use local date components to avoid timezone issues
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const dateKey = `${year}-${month}-${day}`;
    return sessions.filter(session => 
      session.periodic_service_id === service.id && 
      session.scheduled_date === dateKey
    );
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

  // Get session status badge color (different from service status)
  const getSessionStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-gradient-to-r from-blue-50 to-blue-100 text-blue-800 border-blue-200 shadow-sm';
      case 'pending':
        return 'bg-gradient-to-r from-yellow-50 to-yellow-100 text-yellow-800 border-yellow-200 shadow-sm';
      case 'missed':
        return 'bg-gradient-to-r from-red-50 to-red-100 text-red-800 border-red-200 shadow-sm';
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
                      {dayServices.slice(0, 2).map(service => {
                        const serviceSessions = getSessionsForDateAndService(date, service);
                        const hasSessions = serviceSessions.length > 0;
                        
                        // Debug: Log worker data
                        console.log('Service worker data:', {
                          serviceId: service.id,
                          serviceName: service.service_name,
                          workers: service.workers,
                          assigned_staff: service.assigned_staff
                        });
                        
                        return (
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
                              {hasSessions ? (
                                <span className="font-medium text-xs">
                                  Session {serviceSessions[0].session_number}
                                  {service.total_sessions && ` of ${service.total_sessions}`}
                                </span>
                              ) : service.appointment_datetime ? (
                                <span className="font-medium text-xs">{formatTime(service.appointment_datetime)}</span>
                              ) : (
                                <span className="font-medium text-xs">Scheduled</span>
                              )}
                              {service.is_conflict && (
                                <AlertTriangle className="h-2 w-2 sm:h-3 sm:w-3 text-red-600 ml-auto" />
                              )}
                            </div>
                            <div className="truncate font-semibold text-xs">{service.service_name}</div>
                            <div className="truncate text-xs opacity-75">
                              {service.customer?.name || 'Unknown Customer'}
                            </div>
                            {hasSessions && (
                              <div className="flex items-center gap-1 mt-1">
                                <Badge 
                                  variant="outline" 
                                  className={`text-xs ${getSessionStatusBadgeColor(serviceSessions[0].status)}`}
                                >
                                  {serviceSessions[0].status.charAt(0).toUpperCase() + serviceSessions[0].status.slice(1)}
                                </Badge>
                              </div>
                            )}
                            <div className="flex items-center gap-1 mt-1">
                              <User className="h-2 w-2 text-gray-600" />
                              <span className={`text-xs font-medium ${
                                (service.workers?.name || service.assigned_staff?.name || serviceSessions[0]?.assigned_staff?.name) 
                                  ? 'text-gray-700' 
                                  : 'text-gray-500 italic'
                              }`}>
                                {service.workers?.name || service.assigned_staff?.name || serviceSessions[0]?.assigned_staff?.name || 'No worker assigned'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                      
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
                <div className="w-4 h-4 bg-gradient-to-r from-blue-400 to-blue-500 rounded-full shadow-sm"></div>
                <span className="text-sm font-medium text-gray-700">Completed</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gradient-to-r from-yellow-400 to-yellow-500 rounded-full shadow-sm"></div>
                <span className="text-sm font-medium text-gray-700">Pending</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gradient-to-r from-red-400 to-red-500 rounded-full shadow-sm"></div>
                <span className="text-sm font-medium text-gray-700">Missed</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gradient-to-r from-gray-400 to-gray-500 rounded-full shadow-sm"></div>
                <span className="text-sm font-medium text-gray-700">Cancelled</span>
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
