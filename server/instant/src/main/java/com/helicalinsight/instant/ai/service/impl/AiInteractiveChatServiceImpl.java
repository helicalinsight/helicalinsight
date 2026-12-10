package com.helicalinsight.instant.ai.service.impl;

import com.google.gson.JsonObject;
import com.helicalinsight.efw.controllerutils.ControllerUtils;
import com.helicalinsight.efw.exceptions.EfwServiceException;
import com.helicalinsight.instant.ai.payload.InteractiveChatPayload;
import com.helicalinsight.instant.ai.payload.IInstantBIPayload;
import com.helicalinsight.instant.ai.service.IInstantBIService;
import com.helicalinsight.instant.ai.service.InstantBIServiceFactory;
import com.helicalinsight.instant.ai.util.InstantBIStreamSession;
import com.helicalinsight.instant.ai.util.InstantBIUtils;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.util.concurrent.Callable;

@Service(InstantBIServiceFactory.INTERACTIVE_CHAT_SERVICE)
public class AiInteractiveChatServiceImpl implements IInstantBIService {

    private static final Logger logger = LoggerFactory.getLogger(AiInteractiveChatServiceImpl.class);


    @Override
    public void execute(IInstantBIPayload instantBIPayload, HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        InteractiveChatPayload payload = (InteractiveChatPayload) instantBIPayload;
        String input = payload.getInput();
        String chatid = payload.getChatid();
        String chatSeqId = payload.getChatSeqId();
        String subject = payload.getSubject();
        try {
            Callable<JsonObject> bodyPreparer = () ->
                    InstantBIUtils.buildInteractiveChatRequest(
                            request, input, chatid, chatSeqId, subject, payload.getMode(),
                            payload.getRemoveColsInFilter());
            if (InstantBIUtils.isStreamResponseEnabled()) {
                new InstantBIStreamSession(response, InstantBIUtils.resolveRequestId(request))
                        .forwardFromPython("/interactive", bodyPreparer.call());
                return;
            }
            String botResponse = InstantBIServiceFactory.getHttpService().executeCancellableCall(
                    request, bodyPreparer, "/interactive");
            JsonObject responseObject = InstantBIUtils.prepareResponse(input, botResponse, null);
            // status 0 + response.message so the axios interceptor toasts automatically
            InstantBIUtils.sendResponse(
                    response,
                    ControllerUtils.isAjax(request),
                    InstantBIUtils.buildStatusEnvelope(responseObject));
        } catch (EfwServiceException exception) {
            if (InstantBIUtils.isAbortException(exception)) {
                logger.info("Interactive chat request aborted for requestId={}", InstantBIUtils.resolveRequestId(request));
                return;
            }
            ControllerUtils.handleFailure(response, ControllerUtils.isAjax(request), exception);
        } catch (Exception exception) {
            ControllerUtils.handleFailure(response, ControllerUtils.isAjax(request), exception);
        }
    }
}
