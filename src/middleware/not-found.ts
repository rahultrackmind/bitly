import type { NextFunction, Request, RequestHandler, Response } from "express";
export const notFound: RequestHandler = (
  req: Request,
  res: Response,
  _next: NextFunction,
) => {
  res.status(404).json({
    error: `No route for ${req.method} ${req.path}`,
    code: "NOT_FOUND",
  });
};
