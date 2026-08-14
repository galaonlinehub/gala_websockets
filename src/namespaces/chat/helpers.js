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

// FIXME v2 incompatibility: the v2 endpoint is `PUT chats/{chat}/unread-count`
// (singular) and only ever updates the *caller's own* unread_count, using the
// requesting token's identity — it deliberately dropped legacy's ability to
// set an arbitrary {user_id, unread_count} array for other participants
// (that was an authorization bug on the legacy side). This function is called
// with a multi-participant payload built server-side (see handlers.js), which
// has no v2 equivalent as a single request. Needs a product/backend decision
// before remapping: either fan this out into one authenticated call per
// participant (requires holding each participant's token, which this
// service doesn't have), or move the fan-out server-side into
// MessageService::store on the Laravel side. Left unmapped intentionally —
// do not just rename the path, the payload shape v2 accepts is incompatible.
export const updateUnreadCounts = async (unreadCounts, chatId, context) => {
  try {
    const client = makeAuthenticatedRequest(context.token, context.isDev);
    const result = await client.put(`/chat/${chatId}/unread-counts`, {
      participants: unreadCounts,
    });
    return result.data;
  } catch (error) {
    console.error("Failed to update unread counts:", error);
    return null;
  }
};

// FIXME v2 incompatibility: see updateUnreadCounts above — same endpoint,
// same incompatible multi-participant payload shape.
export const unreadCount = async (data, chat_id, context) => {
  const client = makeAuthenticatedRequest(context.token, context.isDev);
  return await client.put(`chat/${chat_id}/unread-counts`, {
    participants: data,
  });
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
