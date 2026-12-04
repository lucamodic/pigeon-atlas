import {
  attemptKey,
  credentials,
  json,
  sameOrigin,
  setSession,
} from "@/lib/auth";
import { safeEqual } from "@/lib/session.mjs";
import { db } from "@/lib/db";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const errorId = randomUUID();
  let step = "INITIALIZATION";

  if (!sameOrigin(req)) {
    return json({ error: "Solicitud no permitida." }, 403);
  }

  try {
    step = "PARSE_REQUEST";
    const body = await req.json();

    if (
      typeof body?.username !== "string" ||
      typeof body?.password !== "string" ||
      body.username.length > 256 ||
      body.password.length > 1024
    ) {
      return json({ error: "Credenciales inválidas." }, 400);
    }

    step = "ENVIRONMENT_VARIABLES";

    const required = [
      "APP_USERNAME",
      "APP_PASSWORD",
      "SESSION_SECRET",
      "SUPABASE_URL",
      "SUPABASE_SECRET_KEY",
    ];

    const missing = required.filter((key) => !process.env[key]);

    if (missing.length) {
      throw new Error(`Missing environment variables: ${missing.join(", ")}`);
    }

    if (process.env.SESSION_SECRET!.length < 32) {
      throw new Error("SESSION_SECRET must have at least 32 characters");
    }

    step = "AUTH_CONFIGURATION";
    const c = credentials();
    const key = attemptKey(req);

    step = "SUPABASE_CONNECTION";
    const client = db();

    step = "SUPABASE_RPC_PIGEON_LOGIN_ATTEMPT";
    const { data: allowed, error } = await client.rpc("pigeon_login_attempt", {
      p_key: key,
    });

    if (error) throw error;

    if (!allowed) {
      return json(
        {
          error: "Demasiados intentos. Probá en 15 minutos.",
        },
        429,
      );
    }

    step = "VALIDATE_CREDENTIALS";

    const correctUser = safeEqual(body.username, c.username);
    const correctPassword = safeEqual(body.password, c.password);

    if (!correctUser || !correctPassword) {
      return json(
        {
          error: "Usuario o contraseña incorrectos.",
        },
        401,
      );
    }

    step = "CLEAR_LOGIN_LIMITS";

    const { error: deleteError } = await client
      .from("pigeon_login_limits")
      .delete()
      .eq("key", key);

    if (deleteError) throw deleteError;

    step = "CREATE_SESSION_COOKIE";
    await setSession();

    return json({ ok: true });
  } catch (error) {
    const err = error as {
      message?: string;
      code?: string;
      stack?: string;
    };

    console.error("[PIGEON ATLAS LOGIN ERROR]", {
      errorId,
      file: "app/api/login/route.ts",
      step,
      message: err?.message ?? "Unknown error",
      code: err?.code,
      stack: err?.stack,
    });

    return json(
      {
        error: "Error interno del servidor",
        errorId,
        file: "app/api/login/route.ts",
        step,
        message: err?.message ?? "Unknown error",
        code: err?.code ?? null,
      },
      503,
    );
  }
}
