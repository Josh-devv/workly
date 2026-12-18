using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Workly.Api.Dtos.VideoWorkflow;
using Workly.Api.Services.VideoWorkflow;

namespace Workly.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/video-deliverables")]
public sealed class VideoDeliverablesController(
    IVideoWorkflowService workflowService,
    ILogger<VideoDeliverablesController> logger
) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<VideoDeliverableDto>>> GetDeliverables(
        [FromQuery] Guid? projectId,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        try
        {
            return Ok(await workflowService.GetDeliverablesAsync(
                userId,
                projectId,
                cancellationToken));
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Failed to retrieve video deliverables.");
            return StatusCode(500, new { message = "An error occurred while retrieving deliverables." });
        }
    }

    [HttpPost]
    public async Task<ActionResult<VideoDeliverableDto>> CreateDeliverable(
        CreateVideoDeliverableDto request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        try
        {
            var result = await workflowService.CreateDeliverableAsync(
                request,
                userId,
                cancellationToken);
            if (!result.IsSuccess)
                return this.ToFailureResult(result);

            return CreatedAtAction(
                nameof(GetDeliverables),
                new { projectId = request.ProjectId },
                result.Value);
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Failed to create a video deliverable.");
            return StatusCode(500, new { message = "An error occurred while creating the deliverable." });
        }
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<VideoDeliverableDto>> UpdateDeliverable(
        Guid id,
        UpdateVideoDeliverableDto request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        try
        {
            var result = await workflowService.UpdateDeliverableAsync(
                id,
                request,
                userId,
                cancellationToken);
            return result.IsSuccess ? Ok(result.Value) : this.ToFailureResult(result);
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Failed to update video deliverable {DeliverableId}.", id);
            return StatusCode(500, new { message = "An error occurred while updating the deliverable." });
        }
    }

    [HttpPatch("{id:guid}/stage")]
    public async Task<ActionResult<VideoDeliverableDto>> UpdateStage(
        Guid id,
        UpdateVideoStageDto request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var result = await workflowService.UpdateStageAsync(
            id,
            request.Stage,
            userId,
            cancellationToken);
        return result.IsSuccess ? Ok(result.Value) : this.ToFailureResult(result);
    }

    [HttpPost("{id:guid}/internal-review")]
    public async Task<ActionResult<VideoDeliverableDto>> ReviewInternally(
        Guid id,
        InternalVideoReviewDto request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var result = await workflowService.ReviewInternallyAsync(
            id,
            request,
            userId,
            cancellationToken);
        return result.IsSuccess ? Ok(result.Value) : this.ToFailureResult(result);
    }

    [HttpPost("{id:guid}/revisions")]
    public async Task<ActionResult<VideoDeliverableDto>> AddRevision(
        Guid id,
        AddVideoRevisionDto request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        try
        {
            var result = await workflowService.AddRevisionAsync(
                id,
                request,
                userId,
                cancellationToken);
            return result.IsSuccess ? Ok(result.Value) : this.ToFailureResult(result);
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Failed to add a revision to {DeliverableId}.", id);
            return StatusCode(500, new { message = "An error occurred while adding the revision." });
        }
    }

    [HttpGet("{id:guid}/comments")]
    public async Task<ActionResult<IEnumerable<VideoCommentDto>>> GetComments(
        Guid id,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var result = await workflowService.GetCommentsAsync(id, userId, cancellationToken);
        return result.IsSuccess ? Ok(result.Value) : this.ToFailureResult(result);
    }

    [HttpPost("{id:guid}/comments")]
    public async Task<ActionResult<VideoCommentDto>> AddComment(
        Guid id,
        CreateVideoCommentDto request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        try
        {
            var result = await workflowService.AddCommentAsync(
                id,
                request,
                userId,
                cancellationToken);
            return result.IsSuccess ? Ok(result.Value) : this.ToFailureResult(result);
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Failed to add a comment to {DeliverableId}.", id);
            return StatusCode(500, new { message = "An error occurred while adding the comment." });
        }
    }

    private bool TryGetUserId(out Guid userId)
    {
        var claim = User.FindFirstValue(ClaimTypes.NameIdentifier) ??
                    User.FindFirstValue("sub");
        return Guid.TryParse(claim, out userId);
    }
}
