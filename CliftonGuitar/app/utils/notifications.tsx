import { supabase } from "../../lib/supabase";

export const sendNotification = async (
  userId: string,
  type: 'sale' | 'update' | 'system',
  title: string,
  message: string
) => {
  try {
    const { error } = await supabase
      .from('notifications')
      .insert({
        user_id: userId,
        type,
        title,
        message,
        is_read: false, // Default to unread
      });

    if (error) {
      console.error("Error sending notification:", error);
    } else {
      console.log("Notification sent successfully!");
    }
  } catch (err) {
    console.error("Unexpected error sending notification:", err);
  }
};

// Helper to notify ALL users (e.g. for a Sale)
// Note: This requires fetching all user IDs first or having a different DB structure.
// For simplicity, we will just fetch all customer IDs and loop (efficient enough for small scale).
export const broadcastNotification = async (
    type: 'sale' | 'update' | 'system',
    title: string,
    message: string
  ) => {
    try {
      // 1. Fetch all customer IDs
      const { data: users, error } = await supabase
        .from('customers')
        .select('user_id');
  
      if (error) throw error;
  
      if (users && users.length > 0) {
        // 2. Prepare bulk insert data
        const notifications = users.map(user => ({
          user_id: user.user_id,
          type,
          title,
          message,
          is_read: false
        }));
  
        // 3. Bulk Insert
        const { error: insertError } = await supabase
          .from('notifications')
          .insert(notifications);
  
        if (insertError) throw insertError;
        console.log(`Broadcasted notification to ${users.length} users.`);
      }
    } catch (err) {
      console.error("Broadcast error:", err);
    }
  };