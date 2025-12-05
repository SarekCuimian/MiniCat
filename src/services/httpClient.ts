import axios from 'axios'

const defaultBaseURL = import.meta.env.VITE_DEFAULT_BASE_URL || '/api'

export const httpClient = axios.create({
  baseURL: defaultBaseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export function setHttpClientBaseURL(url: string) {
  httpClient.defaults.baseURL = url
}

export default httpClient
