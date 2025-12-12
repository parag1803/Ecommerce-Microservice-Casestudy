import axios from "axios";

export async function axiosWithRetry(config, retries = 3, delayMs = 300) {
  let attempt = 0;
  while (true) {
    try {
      return await axios(config);
    } catch (err) {
      attempt += 1;
      if (attempt > retries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
    }
  }
}

