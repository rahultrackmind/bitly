import { redis } from "../cache/redis";

const TAKE_ONE_COUPON = `
  local size = tonumber(ARGV[1])            -- how many coupons the box holds
  local perSecond = tonumber(ARGV[2])       -- how many come back each second

  local t = redis.call('TIME')              -- the shelf's own clock
  local now = tonumber(t[1]) * 1000 + math.floor(tonumber(t[2]) / 1000)

  local box = redis.call('HMGET', KEYS[1], 'coupons', 'time')
  local coupons = tonumber(box[1]) or size  -- a new visitor starts with a full box
  local last = tonumber(box[2]) or now

  coupons = math.min(size, coupons + (now - last) / 1000 * perSecond)

  local allowed = 0
  if coupons >= 1 then
    coupons = coupons - 1
    allowed = 1
  end

  redis.call('HSET', KEYS[1], 'coupons', coupons, 'time', now)
  redis.call('PEXPIRE', KEYS[1], math.ceil(size / perSecond * 1000))

  local waitMs = 0
  if allowed == 0 then waitMs = math.ceil((1 - coupons) / perSecond * 1000) end
  return { allowed, waitMs }
`;
export type Bucket = { capacity: number; perSecond: number };
export type TakeResult = { allowed: boolean; retryAfterMs: number };

export async function takeToken(
  boxName: string,
  bucket: Bucket,
): Promise<TakeResult> {
  const [allowed, waitMs] = (await redis.eval(
    TAKE_ONE_COUPON,
    1,
    boxName,
    bucket.capacity,
    bucket.perSecond,
  )) as [number, number];
  return { allowed: allowed === 1, retryAfterMs: waitMs };
}
