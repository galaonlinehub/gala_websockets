import { makeAuthenticatedRequest } from "../../services/api.js";
import pinnoLogger from "../../utils/pinno-logger.js";

const prepareMessageStatusUpdatePayload = (messages, user_id, status) => ({
  message_ids: messages.map((m) => m.message_id),
  user_id: user_id,
  status: status,
});

export const updateMessageStatus = async (
  messages,
  user_id,
  status,
  context,
) => {
  try {
    const payload = prepareMessageStatusUpdatePayload(
      messages,
      user_id,
      status,
    );
    const client = makeAuthenticatedRequest(context.token, context.isDev);
    const data = await client.post("messages/status", payload);
    return data;
  } catch (error) {
    console.error(
      `Failed to update message status to "${status}":`,
      error.response?.data || error.message,
    );
    return null;
  }
};

// Resets the CALLING user's own unread count for a chat (e.g. when they
// read it) — matches ChatController::updateUnreadCount, which deliberately
// only ever updates the caller's own count via their own token (a Legacy
// bug let any caller set an arbitrary {user_id, unread_count} pair for
// someone else via raw SQL; V2 closed that). There is no V2 equivalent for
// setting another participant's count from here — that increment now
// happens server-side, automatically, in MessageService::store() the
// moment a message is persisted, so nothing else needs to call it.
export const resetOwnUnreadCount = async (chatId, context) => {
  try {
    const client = makeAuthenticatedRequest(context.token, context.isDev);
    const result = await client.put(`/chats/${chatId}/unread-count`, {
      unread_count: 0,
    });
    return result.data;
  } catch (error) {
    console.error("Failed to reset unread count:", error);
    return null;
  }
};

export const updateUserStatus = async (data, context) => {
  const client = makeAuthenticatedRequest(context.token, context.isDev);
  return await client.post("/user-status", data);
};

export const getParticipantsApi = async (chatId, context) => {
  try {
    const client = makeAuthenticatedRequest(context.token, context.isDev);
    const result = await client.get(`chats/${chatId}/participants`);

    const isSuccess =
      result?.data?.status?.toLowerCase() === "success" ||
      result?.data?.message?.toLowerCase() === "success";

    if (isSuccess && Array.isArray(result?.data?.data)) {
      return result.data.data;
    }

    throw new Error("Invalid response format");
  } catch (err) {
    pinnoLogger.error({
      msg: "Failed to fetch participants from API:",
      err: err.message,
    });
    return [];
  }
};
