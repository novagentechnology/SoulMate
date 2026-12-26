package com.novagentechnology.soulmate.common.web;

import java.time.Instant;
import java.util.List;

public record ApiErrorResponse(
    String code, String message, String correlationId, Instant timestamp, List<String> details) {}
