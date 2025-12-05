// Conflict detection utilities for appointment scheduling

export interface Appointment {
  id: string;
  appointment_datetime: string;
  service_duration_minutes: number;
  assigned_staff_id?: string;
  customer_id: string;
  service_name: string;
}

export interface ConflictInfo {
  hasConflict: boolean;
  conflicts: Array<{
    type: 'staff' | 'time' | 'customer';
    conflictingAppointment: Appointment;
    reason: string;
  }>;
}

/**
 * Check for conflicts between appointments
 */
export function detectConflicts(
  newAppointment: Appointment,
  existingAppointments: Appointment[]
): ConflictInfo {
  const conflicts: ConflictInfo['conflicts'] = [];
  
  const newStart = new Date(newAppointment.appointment_datetime);
  const newEnd = new Date(newStart.getTime() + newAppointment.service_duration_minutes * 60000);
  
  for (const existing of existingAppointments) {
    if (existing.id === newAppointment.id) continue; // Skip self
    
    const existingStart = new Date(existing.appointment_datetime);
    const existingEnd = new Date(existingStart.getTime() + existing.service_duration_minutes * 60000);
    
    // Check for time overlap
    const timeOverlap = (newStart < existingEnd && newEnd > existingStart);
    
    if (timeOverlap) {
      // Check for staff conflict
      if (newAppointment.assigned_staff_id && 
          existing.assigned_staff_id && 
          newAppointment.assigned_staff_id === existing.assigned_staff_id) {
        conflicts.push({
          type: 'staff',
          conflictingAppointment: existing,
          reason: `Staff member is already assigned to ${existing.service_name} at this time`
        });
      }
      
      // Check for customer conflict
      if (newAppointment.customer_id === existing.customer_id) {
        conflicts.push({
          type: 'customer',
          conflictingAppointment: existing,
          reason: `Customer already has ${existing.service_name} scheduled at this time`
        });
      }
      
      // General time conflict
      if (!conflicts.some(c => c.conflictingAppointment.id === existing.id)) {
        conflicts.push({
          type: 'time',
          conflictingAppointment: existing,
          reason: `Time slot overlaps with ${existing.service_name}`
        });
      }
    }
  }
  
  return {
    hasConflict: conflicts.length > 0,
    conflicts
  };
}

/**
 * Get available time slots for a given date and staff member
 */
export function getAvailableTimeSlots(
  date: Date,
  staffId: string,
  durationMinutes: number,
  existingAppointments: Appointment[]
): string[] {
  const timeSlots = [];
  
  // Generate all possible time slots (8 AM to 8 PM, 30-minute intervals)
  for (let hour = 8; hour <= 20; hour++) {
    for (let minute = 0; minute < 60; minute += 30) {
      const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
      const appointmentDateTime = new Date(date);
      appointmentDateTime.setHours(hour, minute, 0, 0);
      
      // Check if this time slot is available
      const isAvailable = !hasTimeConflict(
        appointmentDateTime.toISOString(),
        durationMinutes,
        staffId,
        existingAppointments
      );
      
      if (isAvailable) {
        timeSlots.push(timeString);
      }
    }
  }
  
  return timeSlots;
}

/**
 * Check if a specific time slot has conflicts
 */
function hasTimeConflict(
  appointmentDateTime: string,
  durationMinutes: number,
  staffId: string,
  existingAppointments: Appointment[]
): boolean {
  const start = new Date(appointmentDateTime);
  const end = new Date(start.getTime() + durationMinutes * 60000);
  
  return existingAppointments.some(appointment => {
    if (!appointment.assigned_staff_id || appointment.assigned_staff_id !== staffId) {
      return false;
    }
    
    const existingStart = new Date(appointment.appointment_datetime);
    const existingEnd = new Date(existingStart.getTime() + appointment.service_duration_minutes * 60000);
    
    return start < existingEnd && end > existingStart;
  });
}

/**
 * Format conflict information for display
 */
export function formatConflictMessage(conflictInfo: ConflictInfo): string {
  if (!conflictInfo.hasConflict) {
    return 'No conflicts detected';
  }
  
  const conflictTypes = conflictInfo.conflicts.map(c => c.type);
  const uniqueTypes = [...new Set(conflictTypes)];
  
  if (uniqueTypes.includes('staff')) {
    return 'Staff member is double-booked at this time';
  }
  
  if (uniqueTypes.includes('customer')) {
    return 'Customer has another appointment at this time';
  }
  
  return 'Time slot conflicts with existing appointment';
}









