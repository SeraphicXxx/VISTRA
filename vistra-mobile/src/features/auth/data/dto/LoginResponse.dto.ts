export type LoginResponse = {
  user: {
    id: string;
    user_id: string;
    email: string;
    role: string;
  };
  access_token: string;
  refresh_token: string;
};
