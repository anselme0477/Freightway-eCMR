import { supabase } from './supabase';

export type DriverPinStatus = {
  mustSetPin: boolean;
  isLocked: boolean;
};

export async function fetchDriverPinStatus(): Promise<DriverPinStatus> {
  const { data, error } = await supabase.rpc('driver_pin_status');
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (typeof row !== 'object' || row === null) {
    return { mustSetPin: true, isLocked: false };
  }
  const entry = row as { must_set_pin?: boolean; is_locked?: boolean };
  return {
    mustSetPin: !!entry.must_set_pin,
    isLocked: !!entry.is_locked,
  };
}

export async function setDriverPin(pin: string): Promise<void> {
  const { error } = await supabase.rpc('set_driver_pin', { p_pin: pin });
  if (error) throw error;
}

export async function verifyDriverPin(pin: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('verify_driver_pin', { p_pin: pin });
  if (error) throw error;
  return data === true;
}