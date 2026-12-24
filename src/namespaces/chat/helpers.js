import { config } from "../../config/index.js";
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

// May this user post in this chat? Class group chats are teacher-only for
// now. Asked before a message is relayed live, so a student's message
// there never reaches anyone. Cached for 5 minutes per chat and user.
// Fails open on errors other than a refusal: the backend still refuses to
// save a message the sender may not post, so the worst case is a brief
// live echo during an outage, never a stored message.
const CAN_POST_TTL_SECONDS = 300;

export const canPostInChat = async (chatId, userId, context, redisOps) => {
  const key = config.redis.keys.canPost(chatId, userId);
  const cached = await redisOps.getString(key, false);
  if (cached === "1" || cached === "0") return cached === "1";

  let allowed = true;
  try {
    const client = makeAuthenticatedRequest(context.token, context.isDev);
    const result = await client.get(`chats/${chatId}/posting`);
    allowed = result?.data?.data?.can_post !== false;
  } catch (err) {
    const status = err?.response?.status;
    if (status === 403 || status === 401) {
      allowed = false;
    } else {
      pinnoLogger.warn({ msg: "Couldn't check chat posting rights", status, err: err.message });
      return true; // not cached: ask again next time
    }
  }

  await redisOps.setString(key, allowed ? "1" : "0", CAN_POST_TTL_SECONDS);
  return allowed;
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
