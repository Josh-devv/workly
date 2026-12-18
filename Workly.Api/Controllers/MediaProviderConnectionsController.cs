using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Workly.Api.Dtos.MediaProviders;
using Workly.Api.Services.MediaProviders;

namespace Workly.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/provider-connections")]
public sealed class MediaProviderConnectionsController(
    IMediaProviderService providerService,
    IConfiguration configuration,
    ILogger<MediaProviderConnectionsController> logger
) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<MediaProviderConnectionDto>>> GetConnections(
        [FromQuery] Guid organizationId,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var result = await providerService.GetConnectionsAsync(
            organizationId,
            userId,
            cancellationToken);
        return result.IsSuccess ? Ok(result.Value) : this.ToFailureResult(result);
    }

    [HttpPost("{provider}/connect")]
    public async Task<ActionResult<MediaProviderConnectUrlDto>> BeginConnect(
        string provider,
        ConnectMediaProviderDto request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var result = await providerService.BeginConnectAsync(
            provider,
            request.OrganizationId,
            userId,
            cancellationToken);
        return result.IsSuccess ? Ok(result.Value) : this.ToFailureResult(result);
    }

    [AllowAnonymous]
    [HttpGet("{provider}/callback")]
    public async Task<IActionResult> CompleteConnect(
        string provider,
        [FromQuery] string? state,
        [FromQuery] string? code,
        [FromQuery] string? error,
        CancellationToken cancellationToken)
    {
        var frontendUrl = configuration["Integrations:FrontendUrl"];
        if (!Uri.TryCreate(frontendUrl, UriKind.Absolute, out var frontendUri) ||
            frontendUri.Scheme is not ("https" or "http"))
        {
            logger.LogError("Media provider callback frontend URL is not configured.");
            return StatusCode(503, new { message = "Provider callback URL is not configured." });
        }

        var succeeded = false;
        var organizationId = (Guid?)null;
        if (string.IsNullOrWhiteSpace(error) &&
            !string.IsNullOrWhiteSpace(state) &&
            !string.IsNullOrWhiteSpace(code))
        {
            try
            {
                var result = await providerService.CompleteConnectAsync(
                    provider,
                    state,
                    code,
                    cancellationToken);
                succeeded = result.Succeeded;
                organizationId = result.OrganizationId;
            }
            catch (Exception exception)
            {
                logger.LogError(
                    exception,
                    "Media provider OAuth callback failed for provider {Provider}.",
                    provider);
            }
        }

        var query = new Dictionary<string, string?>
        {
            ["provider"] = provider,
            ["status"] = succeeded ? "connected" : "failed"
        };
        if (organizationId is Guid id)
            query["organizationId"] = id.ToString();

        var callbackUrl = new Uri(
            frontendUri,
            "/dashboard/integrations?" +
            string.Join(
                "&",
                query.Select(pair =>
                    $"{Uri.EscapeDataString(pair.Key)}={Uri.EscapeDataString(pair.Value ?? "")}")));
        return Redirect(callbackUrl.ToString());
    }

    [HttpGet("google-drive/picker-session")]
    public async Task<ActionResult<GooglePickerSessionDto>> GetGooglePickerSession(
        [FromQuery] Guid organizationId,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        try
        {
            var result = await providerService.GetGooglePickerSessionAsync(
                organizationId,
                userId,
                cancellationToken);
            return result.IsSuccess ? Ok(result.Value) : this.ToFailureResult(result);
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Failed to get the Google Picker session.");
            return StatusCode(503, new { message = "Google Drive is temporarily unavailable." });
        }
    }

    [HttpGet("frame-io/projects")]
    public async Task<ActionResult<IEnumerable<FrameIoProjectDto>>> GetFrameIoProjects(
        [FromQuery] Guid organizationId,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        try
        {
            var result = await providerService.GetFrameIoProjectsAsync(
                organizationId,
                userId,
                cancellationToken);
            return result.IsSuccess ? Ok(result.Value) : this.ToFailureResult(result);
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Failed to retrieve Frame.io projects.");
            return StatusCode(503, new { message = "Frame.io is temporarily unavailable." });
        }
    }

    [HttpGet("frame-io/folders/{folderId}/children")]
    public async Task<ActionResult<IEnumerable<FrameIoChildDto>>> GetFrameIoChildren(
        string folderId,
        [FromQuery] Guid organizationId,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        try
        {
            var result = await providerService.GetFrameIoChildrenAsync(
                organizationId,
                folderId,
                userId,
                cancellationToken);
            return result.IsSuccess ? Ok(result.Value) : this.ToFailureResult(result);
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Failed to retrieve Frame.io folder contents.");
            return StatusCode(503, new { message = "Frame.io is temporarily unavailable." });
        }
    }

    [HttpDelete("{provider}")]
    public async Task<ActionResult> Disconnect(
        string provider,
        [FromQuery] Guid organizationId,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var result = await providerService.DisconnectAsync(
            provider,
            organizationId,
            userId,
            cancellationToken);
        return result.IsSuccess ? NoContent() : this.ToFailureResult(result);
    }

    private bool TryGetUserId(out Guid userId)
    {
        var claim = User.FindFirstValue(ClaimTypes.NameIdentifier) ??
                    User.FindFirstValue("sub");
        return Guid.TryParse(claim, out userId);
    }
}
