using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Workly.Api.Dtos.VideoWorkflow;
using Workly.Api.Services.VideoWorkflow;

namespace Workly.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/client-portal")]
public sealed class ClientPortalController(
    IVideoWorkflowService workflowService,
    ILogger<ClientPortalController> logger
) : ControllerBase
{
    [AllowAnonymous]
    [HttpGet("invitations/{token}")]
    public async Task<ActionResult<ClientInvitationLookupDto>> GetInvitation(
        string token,
        CancellationToken cancellationToken)
    {
        var invitation = await workflowService.GetClientInvitationAsync(
            token,
            cancellationToken);
        return invitation is null ? NotFound() : Ok(invitation);
    }

    [HttpPost("invitations")]
    public async Task<ActionResult<ClientInvitationDto>> CreateInvitation(
        CreateClientInvitationDto request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        try
        {
            var result = await workflowService.CreateClientInvitationAsync(
                request,
                userId,
                cancellationToken);
            if (!result.IsSuccess)
                return this.ToFailureResult(result);

            return CreatedAtAction(
                nameof(GetInvitation),
                new { token = result.Value!.Token },
                result.Value);
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Failed to create a client portal invitation.");
            return StatusCode(500, new { message = "An error occurred while creating the invitation." });
        }
    }

    [HttpPost("invitations/{token}/accept")]
    public async Task<ActionResult> AcceptInvitation(
        string token,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var email = User.FindFirstValue(ClaimTypes.Email) ??
                    User.FindFirstValue("email");
        var result = await workflowService.AcceptClientInvitationAsync(
            token,
            userId,
            email,
            cancellationToken);
        return result.IsSuccess
            ? NoContent()
            : this.ToFailureResult(result);
    }

    [HttpGet("deliverables")]
    public async Task<ActionResult<IEnumerable<ClientPortalDeliverableDto>>> GetDeliverables(
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        try
        {
            return Ok(await workflowService.GetClientDeliverablesAsync(
                userId,
                cancellationToken));
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Failed to retrieve client portal deliverables.");
            return StatusCode(500, new { message = "An error occurred while retrieving deliverables." });
        }
    }

    [HttpGet("access")]
    public async Task<ActionResult<ClientPortalAccessDto>> GetAccess(
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        return Ok(new ClientPortalAccessDto(
            await workflowService.HasClientPortalAccessAsync(userId, cancellationToken)));
    }

    [HttpGet("updates")]
    public async Task<ActionResult<IEnumerable<ClientPortalProjectUpdateDto>>> GetProjectUpdates(
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        return Ok(await workflowService.GetClientProjectUpdatesAsync(
            userId,
            cancellationToken));
    }

    [HttpPost("projects/{projectId:guid}/updates")]
    public async Task<ActionResult<ClientPortalProjectUpdateDto>> CreateProjectUpdate(
        Guid projectId,
        CreateClientPortalProjectUpdateDto request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var result = await workflowService.CreateClientProjectUpdateAsync(
            projectId,
            request,
            userId,
            cancellationToken);
        return result.IsSuccess
            ? Ok(result.Value)
            : this.ToFailureResult(result);
    }

    [HttpPost("deliverables/{id:guid}/reviews")]
    public async Task<ActionResult<VideoRevisionDto>> SubmitReview(
        Guid id,
        SubmitClientReviewDto request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var result = await workflowService.SubmitClientReviewAsync(
            id,
            request,
            userId,
            cancellationToken);
        return result.IsSuccess ? Ok(result.Value) : this.ToFailureResult(result);
    }

    [HttpPost("deliverables/{id:guid}/comments")]
    public async Task<ActionResult<VideoCommentDto>> AddComment(
        Guid id,
        CreateVideoCommentDto request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var result = await workflowService.AddClientCommentAsync(
            id,
            request,
            userId,
            cancellationToken);
        return result.IsSuccess ? Ok(result.Value) : this.ToFailureResult(result);
    }

    private bool TryGetUserId(out Guid userId)
    {
        var claim = User.FindFirstValue(ClaimTypes.NameIdentifier) ??
                    User.FindFirstValue("sub");
        return Guid.TryParse(claim, out userId);
    }
}
