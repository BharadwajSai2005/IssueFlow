import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../services/api";

/** GET helper: returns {data, loading, error, reload}. Pass null url to skip. */
export function useFetch(url, params) {
  const [state, setState] = useState({ data: null, loading: !!url, error: null });
  const key = JSON.stringify(params ?? {});
  const load = useCallback(() => {
    if (!url) return Promise.resolve();
    setState((s) => ({ ...s, loading: true, error: null }));
    return api.get(url, { params: JSON.parse(key) })
      .then((r) => setState({ data: r.data, loading: false, error: null }))
      .catch((e) => setState({ data: null, loading: false, error: errorMessage(e) }));
  }, [url, key]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}
